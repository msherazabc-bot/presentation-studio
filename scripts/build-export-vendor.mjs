import {build} from 'vite';
await build({configFile:false,publicDir:false,build:{outDir:'public/studio/vendor',emptyOutDir:true,lib:{entry:'src/studio/exports.js',formats:['es'],fileName:()=> 'exports.js'},rollupOptions:{output:{inlineDynamicImports:true}},minify:true}});
