using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed partial class Studio : Form
{
    static readonly string app = Launch.App;
    Process server;
    WebView2 view;
    Label splash;
    RegisteredWaitHandle subscription;
    bool closing, ready, flushing, failed, hidden, full;
    FormWindowState previous = FormWindowState.Normal;
    readonly string runtime = Path.Combine(app,"runtime");
    string entry;
    long serverReady,webViewReady,navigation;
    readonly StringBuilder log = new StringBuilder();
    readonly Stopwatch uptime = Stopwatch.StartNew();
    [DllImport("dwmapi.dll")]
    static extern int DwmSetWindowAttribute(IntPtr hWnd, int attr, ref int val, int size);

    public Studio(EventWaitHandle signal) {
        AutoScaleMode = AutoScaleMode.Dpi;
        Text = "VibeMotion";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        var bounds = Screen.PrimaryScreen.WorkingArea;
        MinimumSize = new Size(Math.Min(880,bounds.Width), Math.Min(580,bounds.Height));
        Size = new Size(Math.Min(1540,(int)(bounds.Width*.93)), Math.Min(960,(int)(bounds.Height*.91)));
        if (bounds.Width<=1650 || bounds.Height<=920) WindowState = FormWindowState.Maximized;
        if (Launch.Checking) { ShowInTaskbar=false; WindowState=FormWindowState.Normal; }
        BackColor = Color.FromArgb(22,23,27);
        ForeColor = Color.FromArgb(200,184,255);
        splash = new Label { Text = "VibeMotion\n正在载入工作台…", Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleCenter,
            Font = new Font("Microsoft YaHei UI", 15, FontStyle.Bold) };
        Controls.Add(splash);
        Shown += async delegate {
            int on=1;
            DwmSetWindowAttribute(Handle,20,ref on,4);
            subscription = ThreadPool.RegisterWaitForSingleObject(signal, delegate {
                try { BeginInvoke(new Action(BringBack)); } catch(InvalidOperationException) {}
            },null,Timeout.Infinite,false);
            try { await Start(); } catch(Exception e) { Abort(e.GetBaseException().Message); }
        };
        Resize += delegate { Minimize(); };
        FormClosing += OnClose;
        FormClosed += delegate {
            if (subscription != null) subscription.Unregister(null);
            if (view!=null) view.Dispose();
            if (server!=null) {
                try {
                    server.StandardInput.Close();
                    if (!server.WaitForExit(5000) && !server.HasExited) server.Kill();
                } catch (Exception) {}
                server.Dispose();
            }
        };
    }
    void BringBack(){
        if (WindowState==FormWindowState.Minimized) WindowState=previous;
        Show();Activate();
        if(view!=null)view.Focus();
    }
    void Abort(string message) {
        if(closing || failed || IsDisposed) return;
        failed=true;
        Launch.Fail(message);
        closing=true; Close();
    }
    async Task Start() {
        string node=Path.Combine(runtime,"node.exe");
        if (!File.Exists(node)) throw new IOException("缺少运行文件。请将完整压缩包解压之后再启动。");
        Directory.CreateDirectory(Path.Combine(app,".cache","temp"));
        Directory.CreateDirectory(Path.Combine(app,".cache","webview"));
        CoreWebView2Environment.SetLoaderDllFolderPath(runtime);
        try { CoreWebView2Environment.GetAvailableBrowserVersionString(); }
        catch(WebView2RuntimeNotFoundException) {
            throw new InvalidOperationException("这台电脑缺少 Microsoft Edge WebView2 运行时。安装微软官方的 x64 Evergreen Runtime 后重试。\nhttps://developer.microsoft.com/microsoft-edge/webview2/");
        }
        var info = new ProcessStartInfo(node,"boot.mjs desktop") {
            CreateNoWindow=true, UseShellExecute=false, WorkingDirectory=app, RedirectStandardInput=true,
            RedirectStandardOutput=true, RedirectStandardError=true, StandardOutputEncoding=Encoding.UTF8, StandardErrorEncoding=Encoding.UTF8
        };
        info.EnvironmentVariables.Remove("NODE_OPTIONS");
        info.EnvironmentVariables.Remove("NODE_PATH");
        server = new Process { StartInfo=info, EnableRaisingEvents=true };
        var port=new TaskCompletionSource<int>();
        server.OutputDataReceived+=delegate(object s,DataReceivedEventArgs e){
            int p;
            if (e.Data!=null && e.Data.StartsWith("VMREADY ") && int.TryParse(e.Data.Substring(8),out p) && p>0 && p<=65535) {
                serverReady=uptime.ElapsedMilliseconds;
                port.TrySetResult(p);
            }
        };
        server.ErrorDataReceived+=delegate(object s,DataReceivedEventArgs e){
            if (e.Data!=null) lock(log) if(log.Length<1800) log.AppendLine(e.Data);
        };
        server.Exited+=delegate {
            try { BeginInvoke(new Action(delegate {
                if(!closing){
                    string reason;
                    lock(log) reason=log.ToString();
                    if(ready) {
                        // Leave the canvas open so that unsaved work can still be downloaded.
                        Text="VibeMotion · 本机服务已停止";
                        MessageBox.Show(this,"本机服务意外停止。可在打开的工作台下载方案 JSON，然后重新启动。","VibeMotion",MessageBoxButtons.OK,MessageBoxIcon.Warning);
                    } else port.TrySetException(new Exception("本机服务启动失败，请运行内测自检。\n"+reason));
                }
            })); } catch(InvalidOperationException) {}
        };
        server.Start();
        server.BeginOutputReadLine();
        server.BeginErrorReadLine();
        view = new WebView2 { Dock=DockStyle.Fill, DefaultBackgroundColor=BackColor };
        Controls.Add(view);
        var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(app,".cache","webview"));
        if(closing)return;
        await view.EnsureCoreWebView2Async(env);
        webViewReady=uptime.ElapsedMilliseconds;
        if(closing)return;
        var core=view.CoreWebView2;
        var config=core.Settings;
        config.IsStatusBarEnabled=false;config.AreDevToolsEnabled=false;config.AreHostObjectsAllowed=false;
        config.IsPasswordAutosaveEnabled=false;config.IsGeneralAutofillEnabled=false;
        config.AreBrowserAcceleratorKeysEnabled=false;
        config.IsSwipeNavigationEnabled=false;
        config.IsBuiltInErrorPageEnabled=false;
        core.NewWindowRequested+=delegate(object sender, CoreWebView2NewWindowRequestedEventArgs args) {args.Handled=true;};
        core.PermissionRequested+=delegate(object sender,CoreWebView2PermissionRequestedEventArgs args){
            args.State=CoreWebView2PermissionState.Deny;
        };
        if(await Task.WhenAny(port.Task,Task.Delay(120000))!=port.Task)throw new TimeoutException("工作台启动超时。请检查可用磁盘空间，再重试。");
        entry="http://127.0.0.1:"+(await port.Task)+"/";
        core.NavigationStarting+=delegate(object sender,CoreWebView2NavigationStartingEventArgs args){
            if(args.Uri!=entry && !args.Uri.StartsWith(entry+"#"))args.Cancel=true;
        };
        core.ContainsFullScreenElementChanged+=delegate {FullScreen(core.ContainsFullScreenElement);};
        core.NavigationCompleted+=async delegate(object sender,CoreWebView2NavigationCompletedEventArgs args){
            if (closing || ready) return;
            if (!args.IsSuccess) { Abort("工作台未能加载，请重新启动。\n"+args.WebErrorStatus);return; }
            navigation=uptime.ElapsedMilliseconds;
            ready=true;
            view.BringToFront();splash.Visible=false;
            view.Focus();
            Minimize();
            if(Launch.Checking) {
                try { await Diagnostics(env); closing=true; Close(); }
                catch(Exception e) { Abort(e.ToString()); }
            }
        };
        core.WebMessageReceived+=delegate(object sender,CoreWebView2WebMessageReceivedEventArgs args) {
            if(!args.Source.StartsWith(entry) || !flushing || closing)return;
            string m;
            try {m=args.TryGetWebMessageAsString();}catch{return;}
            if(m=="vm-close-ready")ExitAfterFlush(true);
            else if(m=="vm-close-failed")ExitAfterFlush(false);
        };
        core.Navigate(entry);
    }

    void FullScreen(bool yes){
        if(full==yes)return;
        full=yes;
        if(full){
            previous=WindowState;WindowState=FormWindowState.Normal;
            FormBorderStyle=FormBorderStyle.None; Bounds=Screen.FromControl(this).Bounds;
        }else{
            FormBorderStyle=FormBorderStyle.Sizable;
            WindowState=previous;
        }
    }
    async void Minimize(){
        if (!ready || closing || IsDisposed || view==null) return;
        if(WindowState!=FormWindowState.Minimized && !full)previous=WindowState;
        bool minimize=WindowState==FormWindowState.Minimized;
        if(hidden==minimize)return;
        hidden=minimize;
        var core=view.CoreWebView2;
        try {
            if (minimize) {
                await core.ExecuteScriptAsync("window.dispatchEvent(new Event('vm-hide'))");
                if(!hidden||closing)return;
                view.Visible=false;
                try {core.MemoryUsageTargetLevel=CoreWebView2MemoryUsageTargetLevel.Low;}catch(NotImplementedException){}
                await core.TrySuspendAsync();
                if(!hidden&&!closing)core.Resume();
            } else {
                core.Resume();view.Visible=true;
                try {core.MemoryUsageTargetLevel=CoreWebView2MemoryUsageTargetLevel.Normal;}catch(NotImplementedException){}
                view.Focus();
            }
        }catch(Exception){if(!closing&&!hidden)view.Visible=true;}
    }
    async void OnClose(object sender, FormClosingEventArgs e){
        if(closing || !ready || Launch.Checking){closing=true;return;}
        e.Cancel=true;
        if(flushing)return;
        flushing=true;
        try{
            BringBack();
            var core=view.CoreWebView2;
            var requested=await core.ExecuteScriptAsync("Boolean(window.vmRequestClose && window.vmRequestClose())");
            if(requested=="true"){
                await Task.Delay(10000);
            }
        }catch(Exception){}
        if(!closing && flushing)ExitAfterFlush(false);
    }
    void ExitAfterFlush(bool saved){
        if(closing || !flushing)return;
        flushing=false;
        if(!saved && MessageBox.Show(this,"当前草稿还没有写入磁盘。选择“否”返回工作台保存，或选择“是”放弃最近的修改并退出。","仍要退出 VibeMotion 吗？",
            MessageBoxButtons.YesNo, MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
        closing=true;
        BeginInvoke(new Action(Close));
    }
}
