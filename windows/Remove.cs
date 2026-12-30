using System;
using System.IO;
using System.Text;
using System.Windows.Forms;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Reflection;
[assembly: AssemblyTitle("卸载 VibeMotion")]

internal static class RemoveProgram {
    static string home=PackageIO.Home;
    static string Remove(bool test){
        string mark=PackageIO.Within(home,PackageIO.Stamp);
        string[] data=File.ReadAllLines(mark,PackageIO.Utf);
        PackageIO.Verify(data.Length==5&&data[0]=="VibeMotion.3"&&PackageIO.Equal(home,data[1])&&data[2]==(test?"test":"install"),"安装记录不匹配。请在原安装目录中卸载。");
        if(test)PackageIO.QaRoot(Path.GetDirectoryName(home));
        var files=new List<string>();
        var dirs=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        int kept=0;
        using(var stream=PackageIO.Read("installed.txt"))
        using(var reader=new StreamReader(stream,Encoding.UTF8)){
            for(string line;(line=reader.ReadLine())!=null;){
                string file=PackageIO.Within(home,line.Substring(65));
                if(!File.Exists(file))continue;
                try{
                    using(var opened=File.Open(file,FileMode.Open,FileAccess.Read,FileShare.None)){
                        if(PackageIO.Hash(opened)!=line.Substring(0,64)){kept++;continue;}
                    }
                }catch(IOException){throw new IOException("请先关闭工作台、内测自检和 Agent，并等待所有导出任务结束后再卸载。");}
                files.Add(file);
                for(string dir=Path.GetDirectoryName(file);!PackageIO.Equal(home,dir);dir=Path.GetDirectoryName(dir))dirs.Add(dir);
            }
        }
        foreach(var file in files){
            PackageIO.Normal(file);
            File.Delete(file);
        }
        foreach(var dir in dirs.OrderByDescending(s=>s.Length)){
            PackageIO.Normal(dir);
            if(Directory.Exists(dir)&&!Directory.EnumerateFileSystemEntries(dir).Any())Directory.Delete(dir,false);
        }
        int warnings=0;
        for(int i=0;i<=1;i++)if(data[3+i].Length>0){
            try{PackageIO.Link(test,i==0,home,data[3+i]);}catch{warnings++;}
        }
        File.Delete(mark);
        return "程序已卸载，已移除 "+files.Count+" 个发行文件。\n用户项目、素材、缓存和卸载工具留在原目录。"+
            (kept>0?"\n另保留 "+kept+" 个有修改的文件。":"")+
            (warnings>0?"\n部分快捷方式需手动移除。":"")+"\n\n"+home;
    }
    [STAThread] static void Main(string[] args){
        bool test=args.Length==1&&args[0]=="--test-remove";
        try{
            Application.EnableVisualStyles();
            if(!test&&MessageBox.Show("卸载此目录中的 VibeMotion 3.0 内测版？\n\n"+home+"\n\n项目、导出、缓存和已修改的文件将保留。","卸载 VibeMotion",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
            string result=Remove(test);
            if(test)PackageIO.Guest(true,result);else MessageBox.Show(result,"VibeMotion",MessageBoxButtons.OK,MessageBoxIcon.Information);
        }catch(Exception e){
            Environment.ExitCode=1;
            if(test)PackageIO.Guest(false,e.ToString());else MessageBox.Show(e.GetBaseException().Message,"未能卸载",MessageBoxButtons.OK,MessageBoxIcon.Warning);
        }
    }
}
