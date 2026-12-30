using System;
using System.Diagnostics;
using System.IO;
using System.Drawing;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Windows.Forms;
using System.Collections.Generic;
[assembly: AssemblyVersion("3.0.0.0")]
[assembly: AssemblyCompany("VibeMotion")]
[assembly: AssemblyProduct("VibeMotion Studio")]

internal static class PackageIO {
    internal static readonly string Home=Path.GetDirectoryName(Application.ExecutablePath);
    internal const string RemoveName="卸载 VibeMotion.exe";
    internal const string Stamp="VibeMotion.install";
    internal static readonly Encoding Utf=new UTF8Encoding(false);
    internal static string Hash(Stream stream){
        using(var h=SHA256.Create())return BitConverter.ToString(h.ComputeHash(stream)).Replace("-","").ToLowerInvariant();
    }
    internal static string HashFile(string file){
        using(var f=File.OpenRead(file))return Hash(f);
    }
    internal static Stream Read(string id){
        Stream stream=Assembly.GetExecutingAssembly().GetManifestResourceStream(id);
        if(stream==null)throw new InvalidDataException("安装资源不完整，请重新获取安装文件。");
        return stream;
    }
    internal static void Verify(bool ok,string why){
        if(!ok)throw new InvalidDataException(why);
    }
    internal static bool Equal(string a,string b) {
        return String.Equals(Path.GetFullPath(a).TrimEnd('\\'), Path.GetFullPath(b).TrimEnd('\\'),StringComparison.OrdinalIgnoreCase);
    }
    // Never follow junctions/symlinks while writing or removing files.
    internal static void Normal(string target){
        var part=Path.GetFullPath(target);
        while(!String.IsNullOrEmpty(part)){
            if(Directory.Exists(part)||File.Exists(part))
                Verify((File.GetAttributes(part)&FileAttributes.ReparsePoint)==0,"此位置含链接目录，请选择普通本地文件夹。");
            part=Path.GetDirectoryName(part);
        }
    }
    internal static string Within(string dest,string name){
        var prefix=Path.GetFullPath(dest).TrimEnd('\\')+"\\";
        Verify(!String.IsNullOrWhiteSpace(name)&&!Path.IsPathRooted(name)&&!name.Contains(":")&&!name.Contains("\\")&&!name.Contains(".."),"安装清单路径不合法。");
        var path=Path.GetFullPath(Path.Combine(prefix,name));
        Verify(path.StartsWith(prefix,StringComparison.OrdinalIgnoreCase),"文件超出安装目录。");
        Normal(path);
        return path;
    }
    internal static void NewText(string path,string s){
        using(var f=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None))
        using(var w=new StreamWriter(f,Utf))w.Write(s);
    }
    internal static string QaRoot(string dir){
        DirectoryInfo q=new DirectoryInfo(dir);
        Verify(q.Name.StartsWith("installer-qa-",StringComparison.Ordinal)&&q.Parent!=null&&q.Parent.Name==".cache","测试参数仅限独立的构建验收目录。");
        Normal(dir);
        return dir;
    }
    internal static string Special(bool test,bool desktop,string dir){
        if(test)return Path.Combine(QaRoot(Path.GetDirectoryName(dir)),desktop?"模拟桌面":"模拟开始菜单");
        return Environment.GetFolderPath(desktop?Environment.SpecialFolder.DesktopDirectory:Environment.SpecialFolder.Programs);
    }
    internal static string Link(bool test,bool desktop,string dir,string existing){
        string basePath=Special(test,desktop,dir);
        if(String.IsNullOrEmpty(basePath))throw new IOException("未找到快捷方式目录。");
        if(test)Directory.CreateDirectory(basePath);
        if(!Directory.Exists(basePath))throw new DirectoryNotFoundException("找不到快捷方式目录。");
        string file="";
        if(existing!=null){
            Verify(System.Text.RegularExpressions.Regex.IsMatch(existing,@"^VibeMotion(?: \([0-9]{1,3}\))?\.lnk$"),"快捷方式名称与安装记录不一致。");
            file=Path.Combine(basePath,existing);
            if(!File.Exists(file))return "";
        }else{
            for(int i=1;i<1000;i++){
                file=Path.Combine(basePath,i==1?"VibeMotion.lnk":"VibeMotion ("+i+").lnk");
                if(!File.Exists(file)&&!Directory.Exists(file))break;
            }
            if(File.Exists(file)||Directory.Exists(file))throw new IOException("无法创建快捷方式。");
        }
        string target=Path.Combine(dir,"VibeMotion.exe");
        dynamic shell=null, link=null;
        try{
            shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell",true));
            link=shell.CreateShortcut(file);
            if(existing==null){
                link.TargetPath=target;link.IconLocation=target+",0";link.WorkingDirectory=dir;
                link.Description="VibeMotion 动效工作台";link.Save();
                Verify(File.Exists(file),"创建快捷方式失败。");
            }else if(!String.IsNullOrEmpty((string)link.TargetPath)&&Equal((string)link.TargetPath,target)&&String.IsNullOrEmpty((string)link.Arguments)){
                File.Delete(file);
            }
        }finally{
            if(link!=null)Marshal.FinalReleaseComObject(link);
            if(shell!=null)Marshal.FinalReleaseComObject(shell);
        }
        return Path.GetFileName(file);
    }
    internal static void Guest(bool success, string text){
        Environment.ExitCode=success?0:1;
        try{File.WriteAllText(Path.Combine(Home,"qa-"+Path.GetFileNameWithoutExtension(Application.ExecutablePath)+".txt"),text,Utf);}catch{}
    }
}
