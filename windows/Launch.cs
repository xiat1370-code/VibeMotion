using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Drawing;
using System.Security.Cryptography;
using System.Windows.Forms;
[assembly: AssemblyVersion("3.0.0.0")]
[assembly: AssemblyTitle("VibeMotion")]
[assembly: AssemblyCompany("VibeMotion")]
[assembly: AssemblyProduct("VibeMotion Studio")]

internal static class Launch
{
    public static readonly string Home = AppDomain.CurrentDomain.BaseDirectory;
    public static readonly string App = Path.Combine(Home, "app");
    public static bool Checking;
    public static string CheckDir;
    [DllImport("shell32.dll", CharSet=CharSet.Unicode)]
    static extern int SetCurrentProcessExplicitAppUserModelID(string id);
    internal static string Id {
        get {
            using (var h = SHA256.Create()) {
                return @"Local\VibeMotion3-" + BitConverter.ToString(h.ComputeHash(Encoding.UTF8.GetBytes(Home.ToUpperInvariant())),0,12);
            }
        }
    }
    internal static void Fail(string error) {
        Environment.ExitCode = 1;
        if (Checking) {
            try { File.WriteAllText(Path.Combine(CheckDir, "error.txt"), error, Encoding.UTF8); } catch {}
        } else MessageBox.Show(error, "VibeMotion · 无法启动", MessageBoxButtons.OK, MessageBoxIcon.Error);
    }
    [STAThread] static void Main(string[] args)
    {
        Checking = args.Length == 1 && args[0] == "--self-test";
        try {
            if (Checking) {
                CheckDir = Path.Combine(App, ".cache","check-"+DateTime.UtcNow.ToString("yyyyMMdd-HHmmss-fff"));
                Directory.CreateDirectory(CheckDir);
            }
            bool created;
            using (var show = new EventWaitHandle(false, EventResetMode.AutoReset, Id, out created)) {
                if (!created) {
                    if(Checking) Fail("工作台已在运行。请先保存并关闭同一份程序再复测。");
                    else show.Set();
                    return;
                }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                SetCurrentProcessExplicitAppUserModelID("VibeMotion.Studio.3");
                if (!File.Exists(Path.Combine(App,"runtime","Microsoft.Web.WebView2.Core.dll")))
                    throw new FileNotFoundException("请把压缩包完整解压到可写目录，保留 app 文件夹。");
                Run(show);
            }
        } catch(Exception e) { Fail(e.GetBaseException().Message + "\n请重新完整解压，或打开工具里的内测自检。"); }
    }
    static void Run(EventWaitHandle show) {
        using(var form = new Studio(show)) Application.Run(form);
    }
}
