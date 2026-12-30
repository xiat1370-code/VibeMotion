using Microsoft.Web.WebView2.Core;
using System;
using System.IO;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Windows.Forms;

internal sealed partial class Studio {
    // Only fixed, read-only checks. No socket, remote debugging or dynamic script input.
    async Task Diagnostics(CoreWebView2Environment env) {
        var core=view.CoreWebView2;
        var output=Launch.CheckDir;
        bool ok=false;
        for(int i=0;i<360;i++){
            if(await core.ExecuteScriptAsync("!!document.querySelector('.stage canvas') && !!document.querySelector('.library')")=="true"){ok=true;break;}
            await Task.Delay(250);
        }
        if(!ok)throw new Exception("画布未载入");
        var lines=new List<string>{"url="+entry,"startupMs="+uptime.ElapsedMilliseconds,"runtime="+env.BrowserVersionString};
        bool webgl=await core.ExecuteScriptAsync("!!document.createElement('canvas').getContext('webgl2')")=="true";
        lines.Add("webgl2="+webgl);
        lines.Add("title="+await core.ExecuteScriptAsync("document.title"));
        lines.Add("surface="+await core.ExecuteScriptAsync("Array.from(document.querySelectorAll('.stage canvas'),c=>[c.width,c.height])"));
        bool thumbs=false;
        for(int i=0;i<300;i++){
            const string loaded = "(()=>{const l=document.querySelector('.library'); if(!l) return false; const bottom=l.getBoundingClientRect().bottom;const list=Array.from(l.querySelectorAll('.preset-pick img')).filter(im=>im.getBoundingClientRect().top<bottom);return list.length>0&&list.every(im=>im.complete&&im.naturalWidth>0)})()";
            if(await core.ExecuteScriptAsync(loaded)=="true"){thumbs=true;break;}
            await Task.Delay(200);
        }
        if(!thumbs)throw new InvalidOperationException("可见组件缩略图未加载完成");
        lines.Add("thumbnailsReadyMs="+uptime.ElapsedMilliseconds);
        lines.Add("serverReadyMs="+serverReady);
        lines.Add("webViewReadyMs="+webViewReady);
        lines.Add("navigationMs="+navigation);
        await Task.Delay(800);
        using(var png=File.Create(Path.Combine(output,"studio.png")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,png);
        await Task.Delay(3500);
        await Measure("idle",env,lines);
        WindowState=FormWindowState.Minimized;
        await Task.Delay(1300);
        lines.Add("suspended="+core.IsSuspended);
        await Measure("minimized",env,lines);
        WindowState=FormWindowState.Normal;
        await Task.Delay(600);
        if(core.IsSuspended||!view.Visible||await core.ExecuteScriptAsync("!!document.querySelector('.stage canvas')")!="true")
            throw new InvalidOperationException("无法恢复画布");
        lines.Add("resume=true");
        File.WriteAllLines(Path.Combine(output,"result.txt"),lines);
    }
    async Task Measure(string state,CoreWebView2Environment env,List<string> lines){
        var ids=new HashSet<int>{Process.GetCurrentProcess().Id,server.Id};
        foreach(var p in env.GetProcessInfos())ids.Add(p.ProcessId);
        long cpu=0,bytes=0;
        var start=new Dictionary<int,TimeSpan>();
        foreach(int pid in ids)try{using(var p=Process.GetProcessById(pid))start[pid]=p.TotalProcessorTime;}catch(ArgumentException){}
        var timer=Stopwatch.StartNew();
        await Task.Delay(2500);
        foreach(var row in start)try{
            using(var p=Process.GetProcessById(row.Key)){
                cpu+=(long)(p.TotalProcessorTime-row.Value).TotalMilliseconds;
                bytes+=p.PrivateMemorySize64;
            }
        }catch(ArgumentException){}
        lines.Add(state+"PrivateMiB="+bytes/1048576);
        lines.Add(state+"CpuMs="+cpu);
        lines.Add(state+"WallMs="+timer.ElapsedMilliseconds);
        lines.Add(state+"Processes="+start.Count);
    }
}
