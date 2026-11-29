using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;

// Build with the Windows .NET Framework compiler. No Python or Node runtime required.
internal static class StudioLauncher
{
    const int Port = 5173;
    const string Address = "http://127.0.0.1:5173/studio/";
    static readonly string Root = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "public");
    static TcpListener listener;
    static readonly SemaphoreSlim clients = new SemaphoreSlim(16);

    [STAThread]
    static int Main(string[] args)
    {
        bool smoke = Array.IndexOf(args, "--smoke-test") >= 0;
        Application.EnableVisualStyles();
        try
        {
            if (!File.Exists(Path.Combine(Root, "studio", "index.html")))
                throw new Exception("Extract the complete ZIP first. Keep the public folder beside Presentation Studio.exe.");
            listener = new TcpListener(IPAddress.Loopback, Port);
            listener.Server.ExclusiveAddressUse = true;
            listener.Start(16);
            Thread accept = new Thread(Accept); accept.IsBackground = true; accept.Start();
            if (smoke) { Thread.Sleep(30000); return 0; }

            Form window = new Form();
            window.Text = "Presentation Studio";
            window.ClientSize = new Size(480, 220);
            window.StartPosition = FormStartPosition.CenterScreen;
            window.FormBorderStyle = FormBorderStyle.FixedDialog;
            window.MaximizeBox = false;
            window.Font = new Font("Segoe UI", 10);
            Label label = new Label();
            label.SetBounds(24, 22, 432, 116);
            label.Text = "Presentation Studio is running locally.\r\n\r\nKeep this window open while editing in your browser.\r\nExport an editable project to back up your work.\r\n\r\n" + Address;
            Button open = new Button(); open.Text = "Open Studio"; open.SetBounds(24, 157, 180, 38);
            open.Click += delegate { OpenBrowser(); };
            Button close = new Button(); close.Text = "Stop and close"; close.SetBounds(228, 157, 220, 38);
            close.Click += delegate { window.Close(); };
            window.Controls.AddRange(new Control[] { label, open, close });
            window.Shown += delegate { OpenBrowser(); };
            Application.Run(window);
            return 0;
        }
        catch (Exception error)
        {
            string message = error is SocketException
                ? "Studio could not start on port 5173. Close another Studio launcher or local development server, then try again."
                : error.Message;
            if (!smoke) MessageBox.Show(message, "Presentation Studio", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return 1;
        }
        finally { if (listener != null) listener.Stop(); }
    }

    static void OpenBrowser()
    {
        try { Process.Start(new ProcessStartInfo(Address) { UseShellExecute = true }); }
        catch { MessageBox.Show("Open this address in your browser:\r\n" + Address, "Open Studio"); }
    }

    static void Accept()
    {
        try
        {
            while (true)
            {
                TcpClient client = listener.AcceptTcpClient();
                if (!clients.Wait(0)) { client.Close(); continue; }
                ThreadPool.QueueUserWorkItem(delegate { try { Serve(client); } finally { client.Close(); clients.Release(); } });
            }
        }
        catch (SocketException) { }
        catch (ObjectDisposedException) { }
    }

    static void Serve(TcpClient client)
    {
        try
        {
            client.ReceiveTimeout = 3000; client.SendTimeout = 5000;
            NetworkStream stream = client.GetStream();
            // Bounded ASCII headers only; each connection handles one request and closes.
            StringBuilder header = new StringBuilder();
            while (header.Length < 16384)
            {
                int b = stream.ReadByte(); if (b < 0) return;
                header.Append((char)b);
                if (header.Length >= 4 && header.ToString(header.Length - 4, 4) == "\r\n\r\n") break;
            }
            if (header.Length >= 16384) { Reply(stream, 431, "Headers too large", false); return; }
            string[] lines = header.ToString().Split(new string[] { "\r\n" }, StringSplitOptions.None);
            string[] first = lines[0].Split(' ');
            if (first.Length != 3 || !first[2].StartsWith("HTTP/1.")) { Reply(stream, 400, "Bad request", false); return; }
            bool head = first[0] == "HEAD";
            if (first[0] != "GET" && !head) { Reply(stream, 405, "Method not allowed", false); return; }
            string host = null;
            foreach (string line in lines)
            {
                if (!line.StartsWith("Host:", StringComparison.OrdinalIgnoreCase)) continue;
                if (host != null) { Reply(stream, 400, "Bad request", head); return; }
                host = line.Substring(5).Trim();
            }
            // Reject DNS-rebinding hosts; the service exposes static public files only.
            if (host != "127.0.0.1:" + Port) { Reply(stream, 403, "Forbidden host", head); return; }
            string target = first[1].Split('?')[0];
            if (!target.StartsWith("/") || target.StartsWith("//")) { Reply(stream, 400, "Bad request", head); return; }
            target = Uri.UnescapeDataString(target);
            if (target.Contains("\\") || target.Contains(":") || target.Contains("\0")) { Reply(stream, 403, "Forbidden path", head); return; }
            foreach (string part in target.Split('/'))
                if (part == ".." || part.StartsWith(".")) { Reply(stream, 403, "Forbidden path", head); return; }
            if (target == "/") target = "/studio/index.html";
            if (target.EndsWith("/")) target += "index.html";
            string file = Path.GetFullPath(Path.Combine(Root, target.TrimStart('/').Replace('/', Path.DirectorySeparatorChar)));
            if (!file.StartsWith(Root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) { Reply(stream, 403, "Forbidden path", head); return; }
            // Do not follow junctions/symlinks out of the packaged public directory.
            for (string current = file; current != null && current.Length >= Root.Length; current = Path.GetDirectoryName(current))
                if ((File.Exists(current) || Directory.Exists(current)) && (File.GetAttributes(current) & FileAttributes.ReparsePoint) != 0)
                { Reply(stream, 403, "Forbidden path", head); return; }
            if (!File.Exists(file)) { Reply(stream, 404, "Not found", head); return; }
            byte[] data = File.ReadAllBytes(file);
            Write(stream, 200, "OK", Mime(Path.GetExtension(file)), data, head);
        }
        catch (IOException) { }
        catch (SocketException) { }
        catch (ArgumentException) { }
        catch (UnauthorizedAccessException) { }
        catch (FormatException) { }
    }

    static void Reply(Stream stream, int status, string message, bool head)
    { Write(stream, status, message, "text/plain; charset=utf-8", Encoding.UTF8.GetBytes(message), head); }

    static void Write(Stream stream, int status, string message, string mime, byte[] data, bool head)
    {
        byte[] headers = Encoding.ASCII.GetBytes("HTTP/1.1 " + status + " " + message + "\r\nContent-Type: " + mime +
            "\r\nContent-Length: " + data.Length + "\r\nConnection: close\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\n\r\n");
        stream.Write(headers, 0, headers.Length);
        if (!head) stream.Write(data, 0, data.Length);
    }

    static string Mime(string extension)
    {
        switch (extension.ToLowerInvariant())
        {
            case ".html": return "text/html; charset=utf-8";
            case ".js": case ".mjs": return "text/javascript; charset=utf-8";
            case ".css": return "text/css; charset=utf-8";
            case ".json": return "application/json";
            case ".svg": return "image/svg+xml";
            case ".png": return "image/png";
            case ".jpg": case ".jpeg": return "image/jpeg";
            case ".gif": return "image/gif";
            case ".webp": return "image/webp";
            case ".woff2": return "font/woff2";
            case ".woff": return "font/woff";
            case ".ttf": return "font/ttf";
            case ".otf": return "font/otf";
            default: return "application/octet-stream";
        }
    }
}
