using System;
using System.IO;
using System.Text;
using System.Threading;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using System.Security.Cryptography;

internal static class StudioLauncher
{
    static readonly JavaScriptSerializer Json = new JavaScriptSerializer();
    static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
    static readonly string SettingsFile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PresentationStudio", "ai-settings.bin");
    static Dictionary<string,object> config = Defaults();
    static Process worker; static Form main, settingsForm; static Label status, testStatus;
    static string launchUrl; static bool remember, closing;
    static Dictionary<string,object> Defaults() { return new Dictionary<string,object>{{"provider","openai"},{"protocol","responses"},{"baseUrl","https://api.openai.com/v1"},{"model",""},{"key",""},{"format","schema"}}; }
    static string Value(Dictionary<string,object> d,string key) { return d.ContainsKey(key) ? Convert.ToString(d[key]) : ""; }
    [STAThread]
    static int Main(string[] args)
    {
        if(Array.IndexOf(args,"--crypto-self-test")>=0)
        {
            byte[] plain=Encoding.UTF8.GetBytes("synthetic-test-credential");
            byte[] encrypted=ProtectedData.Protect(plain,null,DataProtectionScope.CurrentUser);
            byte[] decoded=ProtectedData.Unprotect(encrypted,null,DataProtectionScope.CurrentUser);
            return Encoding.UTF8.GetString(decoded)=="synthetic-test-credential" && !Encoding.UTF8.GetString(encrypted).Contains("synthetic-test-credential") ? 0 : 1;
        }
        bool smoke = Array.IndexOf(args,"--smoke-test") >= 0;
        Application.EnableVisualStyles();
        try
        {
            if (!File.Exists(Path.Combine(Root,"public","studio","index.html")) || !File.Exists(Path.Combine(Root,"runtime","node.exe")))
                throw new Exception("Extract the whole ZIP first. Keep public, desktop, server and runtime beside the EXE.");
            if (!smoke) LoadSettings();
            ProcessStartInfo start = new ProcessStartInfo(Path.Combine(Root,"runtime","node.exe"), "\""+Path.Combine(Root,"desktop","local-server.mjs")+"\"");
            start.WorkingDirectory=Root; start.UseShellExecute=false; start.CreateNoWindow=true;
            start.RedirectStandardInput=true; start.RedirectStandardOutput=true; start.RedirectStandardError=true;
            // Do not inherit developer runtime flags or provider keys into the distributed worker.
            foreach (string key in new string[]{"NODE_OPTIONS","NODE_EXTRA_CA_CERTS","OPENAI_API_KEY","GROQ_API_KEY","ANTHROPIC_API_KEY"}) start.EnvironmentVariables.Remove(key);
            worker=Process.Start(start); worker.ErrorDataReceived += delegate {}; worker.BeginErrorReadLine();
            Send("start",config);
            if(smoke)
            {
                var first=worker.StandardOutput.ReadLineAsync();
                if(!first.Wait(10000)||first.Result==null||!first.Result.Contains("\"ready\""))return 1;
                Thread.Sleep(30000);return 0;
            }
            main = new Form {Text="Presentation Studio",ClientSize=new Size(520,275),StartPosition=FormStartPosition.CenterScreen,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,Font=new Font("Segoe UI",10)};
            status=new Label {Text="Starting Studio...",AutoSize=false};status.SetBounds(22,20,476,128);
            Button open=Button(main,"Open Studio",22,161,144);open.Click+=delegate {OpenBrowser();};
            Button ai=Button(main,"AI settings",182,161,144);ai.Click+=delegate {ShowSettings();};
            Button stop=Button(main,"Stop and close",342,161,156);stop.Click+=delegate {main.Close();};
            Label help=new Label {Text="Local edits stay in your browser. Export an editable backup.\r\nAI requests use your own provider account and may incur charges.",AutoSize=false};help.SetBounds(22,212,476,50);
            main.Controls.Add(status);main.Controls.Add(help);
            worker.OutputDataReceived += delegate(object sender,DataReceivedEventArgs e) {
                if(e.Data==null||closing)return;
                try { var data=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(e.Data);main.BeginInvoke((Action)(()=>Handle(data))); } catch {}
            };
            main.Shown+=delegate {worker.BeginOutputReadLine();};
            Application.Run(main);return 0;
        }
        catch {if(!smoke)MessageBox.Show("Studio could not start. Check that the complete ZIP is extracted and port 5173 is free.","Presentation Studio");return 1;}
        finally {closing=true;if(worker!=null){try{worker.StandardInput.Close();if(!worker.WaitForExit(3000))worker.Kill();}catch{}worker.Dispose();}}
    }
    static Button Button(Form f,string text,int x,int y,int width){Button b=new Button {Text=text};b.SetBounds(x,y,width,36);f.Controls.Add(b);return b;}
    static void Send(string action,Dictionary<string,object> value){worker.StandardInput.WriteLine(Json.Serialize(new {action=action,settings=value}));worker.StandardInput.Flush();}
    static void Handle(Dictionary<string,object> data)
    {
        string kind=Value(data,"event");
        if(kind=="ready"){launchUrl=Value(data,"launchUrl");status.Text="Studio is running on this computer.\r\n\r\nKeep this window open while editing.\r\nChoose AI settings to connect your own provider key.\r\nCloud storage is not connected.";OpenBrowser();}
        else if(kind=="settings")ShowSettings();
        else if(kind=="configured")status.Text="AI settings updated.\r\n\r\nReturn to Studio to draft or refine slides.\r\nYour provider's charges and limits apply.\r\nKeep this window open while editing.";
        else if(kind=="test"&&testStatus!=null&&!testStatus.IsDisposed){testStatus.Text=Value(data,"message");if(settingsForm!=null)foreach(Control c in settingsForm.Controls)if(c.Tag as string=="test")c.Enabled=true;}
        else if(kind=="error")MessageBox.Show(Value(data,"message"),"Presentation Studio");
    }
    static void OpenBrowser(){if(launchUrl==null)return;try{Process.Start(new ProcessStartInfo(launchUrl){UseShellExecute=true});}catch{MessageBox.Show("Could not open your default browser. Set a default browser in Windows and try again.","Presentation Studio");}}
    static void LoadSettings()
    {
        if(!File.Exists(SettingsFile))return;
        try{byte[] plain=ProtectedData.Unprotect(File.ReadAllBytes(SettingsFile),null,DataProtectionScope.CurrentUser);try{config=Json.Deserialize<Dictionary<string,object>>(Encoding.UTF8.GetString(plain));remember=true;}finally{Array.Clear(plain,0,plain.Length);}}
        catch{config=Defaults();MessageBox.Show("Saved AI settings could not be opened for this Windows account. Enter your own settings again.","Presentation Studio");}
    }
    static void StoreSettings(Dictionary<string,object> value,bool save)
    {
        if(save){Directory.CreateDirectory(Path.GetDirectoryName(SettingsFile));byte[] plain=Encoding.UTF8.GetBytes(Json.Serialize(value));try{File.WriteAllBytes(SettingsFile,ProtectedData.Protect(plain,null,DataProtectionScope.CurrentUser));}finally{Array.Clear(plain,0,plain.Length);}}
        else if(File.Exists(SettingsFile))File.Delete(SettingsFile);
    }
    static void ShowSettings()
    {
        if(settingsForm!=null&&!settingsForm.IsDisposed){settingsForm.Activate();return;}
        Form f=new Form {Text="AI settings - your provider account",ClientSize=new Size(650,610),StartPosition=FormStartPosition.CenterParent,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,Font=new Font("Segoe UI",10)};settingsForm=f;
        AddLabel(f,"Provider",20,18);ComboBox provider=new ComboBox {DropDownStyle=ComboBoxStyle.DropDownList};provider.Items.AddRange(new object[]{"openai","groq","anthropic","custom"});provider.SetBounds(185,15,440,28);provider.SelectedItem=Value(config,"provider");f.Controls.Add(provider);
        AddLabel(f,"API format",20,60);ComboBox protocol=new ComboBox {DropDownStyle=ComboBoxStyle.DropDownList};protocol.Items.AddRange(new object[]{"responses","chat","anthropic"});protocol.SetBounds(185,57,440,28);protocol.SelectedItem=Value(config,"protocol");f.Controls.Add(protocol);
        TextBox endpoint=Field(f,"HTTPS base URL",102,Value(config,"baseUrl"));
        TextBox model=Field(f,"Model ID",144,Value(config,"model"));
        TextBox key=Field(f,"API key",186,Value(config,"key"));key.UseSystemPasswordChar=true;
        AddLabel(f,"Chat JSON output",20,228);ComboBox format=new ComboBox {DropDownStyle=ComboBoxStyle.DropDownList};format.Items.AddRange(new object[]{"schema","json","prompt"});format.SetBounds(185,225,440,28);format.SelectedItem=Value(config,"format");f.Controls.Add(format);
        CheckBox save=new CheckBox {Text="Remember settings and key, encrypted for this Windows account",Checked=remember};save.SetBounds(20,270,610,30);f.Controls.Add(save);
        Label info=new Label {Text="Use a model ID from your provider. Custom supports compatible APIs, not arbitrary keys.\r\nYour key and presentation text go only to the chosen endpoint.\r\nTest connection sends a short sample and may incur provider charges.\r\nKeys are never included in slide exports or browser storage.",AutoSize=false};info.SetBounds(20,311,610,100);f.Controls.Add(info);
        testStatus=new Label {Text="",AutoSize=false};testStatus.SetBounds(20,414,610,65);f.Controls.Add(testStatus);
        Action update=()=>{string p=Convert.ToString(provider.SelectedItem);bool custom=p=="custom";protocol.Enabled=endpoint.Enabled=custom;
            if(!custom){endpoint.Text=p=="groq"?"https://api.groq.com/openai/v1":p=="anthropic"?"https://api.anthropic.com/v1":"https://api.openai.com/v1";protocol.SelectedItem=p=="groq"?"chat":p=="anthropic"?"anthropic":"responses";}
            format.Enabled=Convert.ToString(protocol.SelectedItem)=="chat";};
        provider.SelectedIndexChanged+=delegate {key.Clear();model.Clear();update();};protocol.SelectedIndexChanged+=delegate {format.Enabled=Convert.ToString(protocol.SelectedItem)=="chat";};update();
        Func<Dictionary<string,object>> draft=()=>{
            Uri uri;if(!Uri.TryCreate(endpoint.Text.Trim(),UriKind.Absolute,out uri)||uri.Scheme!="https"||!String.IsNullOrEmpty(uri.UserInfo)||!String.IsNullOrEmpty(uri.Query)||!String.IsNullOrEmpty(uri.Fragment)||uri.Port!=443)throw new Exception("Enter an HTTPS base URL without credentials or query parameters.");
            if(model.Text.Length>160||key.Text.Length>4096||model.Text.Contains("\n")||key.Text.Contains("\n"))throw new Exception("Check model and key lengths.");
            if(String.IsNullOrWhiteSpace(model.Text)||String.IsNullOrWhiteSpace(key.Text))throw new Exception("Enter your provider's model ID and API key.");
            return new Dictionary<string,object>{{"provider",Convert.ToString(provider.SelectedItem)},{"protocol",Convert.ToString(protocol.SelectedItem)},{"baseUrl",endpoint.Text.Trim().TrimEnd('/')},{"model",model.Text.Trim()},{"key",key.Text.Trim()},{"format",Convert.ToString(format.SelectedItem)}};
        };
        Button test=Button(f,"Test connection",20,493,185);test.Tag="test";test.Click+=delegate {try{Send("test",draft());test.Enabled=false;testStatus.Text="Testing a small sample with the selected provider...";}catch(Exception e){testStatus.Text=e.Message;}};
        Button apply=Button(f,"Apply settings",220,493,185);apply.Click+=delegate {try{var d=draft();StoreSettings(d,save.Checked);config=d;remember=save.Checked;Send("configure",config);key.Clear();f.Close();}catch{testStatus.Text="Could not apply settings. Check the fields and local storage permissions.";}};
        Button forget=Button(f,"Forget key",420,493,205);forget.Click+=delegate {try{StoreSettings(Defaults(),false);config=Defaults();remember=false;Send("configure",config);key.Clear();f.Close();}catch{testStatus.Text="Could not remove saved settings. Check local storage permissions.";}};
        Label footer=new Label {Text="Leave Remember unchecked for session-only use. Closing the launcher stops AI.\r\nNo Studio subscription or cloud account is required for your own-key local AI.",AutoSize=false};footer.SetBounds(20,545,610,50);f.Controls.Add(footer);
        f.FormClosed+=delegate {key.Clear();settingsForm=null;testStatus=null;};f.Show(main);
    }
    static void AddLabel(Form f,string text,int x,int y){Label l=new Label {Text=text};l.SetBounds(x,y,160,26);f.Controls.Add(l);}
    static TextBox Field(Form f,string label,int y,string value){AddLabel(f,label,20,y);TextBox t=new TextBox {Text=value};t.SetBounds(185,y-3,440,28);f.Controls.Add(t);return t;}
}
