using System;
using System.Text;
using System.IO;
using System.IO.Compression;
using System.Windows.Forms;
using System.Drawing;
using System.ComponentModel;
using System.Reflection;
using System.Diagnostics;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Threading;
[assembly: AssemblyTitle("安装 VibeMotion")]

internal static class Installer {
    internal const string Product="VibeMotion 3.0 Preview";
    internal static string DefaultPath(string parent){
        string dest=Path.Combine(parent,Product);
        for(int i=2;Directory.Exists(dest)||File.Exists(dest);i++)dest=Path.Combine(parent,Product+" ("+i+")");
        return dest;
    }
    internal static string Install(string dir,bool test,bool desktop,bool menu,Action<int> step){
        PackageIO.Verify(Path.IsPathRooted(dir)&&!dir.StartsWith("\\\\"),"请选择本机的绝对路径。");
        dir=Path.GetFullPath(dir).TrimEnd('\\');
        PackageIO.Verify(dir.Length<118,"请选用较短的安装路径，如 D:\\Apps\\VibeMotion。");
        PackageIO.Verify(!Directory.Exists(dir)&&!File.Exists(dir),"这个位置已存在。请选择新的文件夹，避免覆盖已有应用或项目。");
        PackageIO.Normal(dir);
        string parent=Path.GetDirectoryName(dir);
        PackageIO.Verify(new DriveInfo(Path.GetPathRoot(dir)).AvailableFreeSpace>750L*1024*1024,"可用空间不足。请选择至少有 750 MiB 空间的本地磁盘。");
        string work=Path.Combine(parent,"VM-"+Guid.NewGuid().ToString("N").Substring(0,12));
        PackageIO.Normal(work);
        PackageIO.Verify(!Directory.Exists(work)&&!File.Exists(work),"临时工作目录已存在，请重试。");
        Directory.CreateDirectory(work);
        var files=new List<string>();
        var folders=new HashSet<string>();
        try{
            using(var data=PackageIO.Read("payload.zip")){
                string expect;
                using(var t=new StreamReader(PackageIO.Read("package.sha256")))expect=t.ReadToEnd().Trim();
                PackageIO.Verify(PackageIO.Hash(data)==expect,"安装包校验不匹配，请重新下载完整文件。");
                data.Position=0;
                step(8);
                using(var zip=new ZipArchive(data,ZipArchiveMode.Read,true,Encoding.UTF8)){
                    int pos=0;
                    foreach(var entry in zip.Entries){
                        PackageIO.Verify(entry.FullName.StartsWith("VibeMotion/",StringComparison.Ordinal),"安装文件清单无效。");
                        string name=entry.FullName.Substring("VibeMotion/".Length);
                        string path=PackageIO.Within(work,name);
                        PackageIO.Verify(path.Length<255&&Path.Combine(dir,name).Length<255,"安装路径过长，请选择较短的路径。");
                        Directory.CreateDirectory(Path.GetDirectoryName(path));
                        for(string folder=Path.GetDirectoryName(path);!PackageIO.Equal(folder,work);folder=Path.GetDirectoryName(folder))folders.Add(folder);
                        using(var src=entry.Open())
                        using(var dest=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                            files.Add(path);
                            src.CopyTo(dest);
                            PackageIO.Verify(dest.Length==entry.Length,"解压文件不完整。");
                        }
                        if(++pos%8==0)step(8+pos*86/zip.Entries.Count);
                    }
                }
            }
            string remove=PackageIO.Within(work,PackageIO.RemoveName);
            using(var stream=PackageIO.Read("remove.exe"))
            using(var f=new FileStream(remove,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                files.Add(remove);stream.CopyTo(f);
            }
            PackageIO.Verify(File.Exists(Path.Combine(work,"VibeMotion.exe"))&&File.Exists(Path.Combine(work,"app","integrity.json")),"缺少程序文件。");
            PackageIO.Normal(dir);
            Directory.Move(work,dir);
        }catch{
            // No recursive cleanup. Only remove files explicitly created here.
            foreach(var f in files)try{PackageIO.Normal(f);File.Delete(f);}catch{}
            var ordered=new List<string>(folders);
            ordered.Sort((a,b)=>b.Length-a.Length);
            ordered.Add(work);
            foreach(var folder in ordered)try{PackageIO.Normal(folder);Directory.Delete(folder,false);}catch{}
            throw;
        }
        step(96);
        string d="",m="",warn="";
        if(desktop)try{d=PackageIO.Link(test,true,dir,null);}catch(Exception e){warn+="桌面快捷方式未创建。"+e.GetBaseException().Message+"\n";}
        if(menu)try{m=PackageIO.Link(test,false,dir,null);}catch(Exception e){warn+="开始菜单快捷方式未创建。"+e.GetBaseException().Message+"\n";}
        PackageIO.NewText(PackageIO.Within(dir,PackageIO.Stamp),String.Join("\n",new string[]{"VibeMotion.3",dir,test?"test":"install",d,m})+"\n");
        step(100);
        return warn;
    }
    [STAThread] static void Main(string[] args){
        bool preview=args.Length==1&&args[0]=="--test-layout";
        bool test=preview||(args.Length==1&&args[0]=="--test-install");
        try{
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            if(test){
                string dir=Path.Combine(PackageIO.QaRoot(PackageIO.Home),"模拟用户 安装");
                foreach(int dpi in preview?new int[]{96,120,144,192}:new int[]{0})using(var view=new SetupWindow(dpi)){
                    view.StartPosition=FormStartPosition.Manual;
                    view.ShowInTaskbar=false;
                    view.Location=new Point(-10000,-10000);
                    view.Show();
                    Application.DoEvents();
                    using(var bmp=new Bitmap(view.Width,view.Height)){
                        view.DrawToBitmap(bmp,new Rectangle(Point.Empty,view.Size));
                        bmp.Save(Path.Combine(PackageIO.Home,"安装界面"+(dpi==0?"":dpi.ToString())+".png"),System.Drawing.Imaging.ImageFormat.Png);
                    }
                }
                if(preview){PackageIO.Guest(true,"OK");return;}
                string warnings=Install(dir,true,true,true,value=>{});
                if(warnings!="")throw new IOException(warnings);
                PackageIO.Guest(true,"OK\n"+dir);
            }else Application.Run(new SetupWindow());
        }catch(Exception e){
            Environment.ExitCode=1;
            if(test)PackageIO.Guest(false,e.ToString());else MessageBox.Show(e.GetBaseException().Message,"安装失败",MessageBoxButtons.OK,MessageBoxIcon.Error);
        }
    }
}

internal sealed class SetupWindow:Form {
    readonly Color ink=Color.FromArgb(240,240,245),dim=Color.FromArgb(185,185,200),accent=Color.FromArgb(191,166,255);
    readonly TextBox dest=new TextBox();
    Label title,explain,note;
    Button go,cancel,browse;
    CheckBox desktop,startMenu,launch;
    ProgressBar bar;
    bool installing,done;
    string path;
    Label Caption(string text,int x,int y,int w,int h,float sz,bool bold,Color c){
        var label=new Label{Left=x,Top=y,Width=w,Height=h,Font=new Font("Microsoft YaHei UI",sz,bold?FontStyle.Bold:FontStyle.Regular),ForeColor=c,Text=text,TextAlign=ContentAlignment.MiddleLeft};
        Controls.Add(label);return label;
    }
    Button Btn(string text,int x,int y,int w,bool primary){
        var btn=new Button{Text=text,Left=x,Top=y,Width=w,Height=38,TextAlign=ContentAlignment.MiddleCenter,FlatStyle=FlatStyle.Flat,BackColor=primary?accent:Color.FromArgb(44,45,54),ForeColor=primary?Color.FromArgb(23,20,34):ink,Cursor=Cursors.Hand};
        btn.FlatAppearance.BorderSize=0;Controls.Add(btn);return btn;
    }
    CheckBox Option(string text,int y){
        var c=new CheckBox{Left=32,Top=y,Width=472,Height=29,Text=text,Checked=true,ForeColor=ink};
        Controls.Add(c);return c;
    }
    internal SetupWindow(int previewDpi=0){
        SuspendLayout();
        AutoScaleMode=AutoScaleMode.None;
        Font=new Font("Microsoft YaHei UI",10.5f);
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Text="安装 VibeMotion";
        StartPosition=FormStartPosition.CenterScreen;
        FormBorderStyle=FormBorderStyle.FixedSingle;
        MaximizeBox=false;MinimizeBox=true;
        BackColor=Color.FromArgb(24,25,30);ForeColor=ink;
        ClientSize=new Size(614,462);
        var brand=new PictureBox{Image=Icon.ToBitmap(),SizeMode=PictureBoxSizeMode.Zoom,Left=31,Top=22,Width=36,Height=36};
        Controls.Add(brand);
        Caption("VibeMotion",75,19,225,39,15,true,ink);
        Caption("3.0  预览版 5.1     ·     Windows x64",307,22,275,34,9.5f,false,accent).TextAlign=ContentAlignment.MiddleRight;
        title=Caption("安装到这台电脑",28,72,505,41,18,true,ink);
        explain=Caption("仅为当前用户安装。项目和导出文件会保存在下方目录中。",30,117,552,28,10,false,dim);
        dest.BorderStyle=BorderStyle.FixedSingle;dest.BackColor=Color.FromArgb(38,39,46);dest.ForeColor=ink;
        dest.SetBounds(32,165,437,32);dest.Font=new Font("Segoe UI",10);
        dest.Text=Installer.DefaultPath(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs"));
        dest.AccessibleName="安装路径";Controls.Add(dest);
        browse=Btn("选择位置",481,159,101,false);
        browse.Click+=delegate{
            using(var p=new FolderBrowserDialog{Description="选择上级文件夹，程序会在里面新建独立目录。"}){
                if(p.ShowDialog(this)==DialogResult.OK)dest.Text=Installer.DefaultPath(p.SelectedPath);
            }
        };
        desktop=Option("创建桌面快捷方式",213);
        startMenu=Option("添加到开始菜单",245);
        launch=Option("安装完成后打开工作台",277);
        note=Caption("请预留至少 750 MiB 空间。运行工作台需要 Microsoft Edge WebView2。\n网页导入和离线导出还需要 Edge 或 Chrome。",30,308,552,58,9.6f,false,dim);
        bar=new ProgressBar{Left=32,Top=369,Width=550,Height=7,Maximum=100,Visible=false,Style=ProgressBarStyle.Continuous};Controls.Add(bar);
        cancel=Btn("取消",360,393,92,false);
        go=Btn("开始安装",464,393,118,true);
        go.Click+=Run;cancel.Click+=delegate{Close();};
        AcceptButton=go;CancelButton=cancel;
        FormClosing+=delegate(object o,FormClosingEventArgs e){if(installing)e.Cancel=true;};
        // Start with logical 96-DPI coordinates. Scale font metrics and control
        // rectangles together once, including on Framework without a dpi config.
        float factor;
        using(var g=Graphics.FromHwnd(IntPtr.Zero))factor=previewDpi>0?previewDpi/96f:g.DpiX/96f;
        if(previewDpi==0){
            var area=Screen.PrimaryScreen.WorkingArea;
            factor=Math.Max(.85f,Math.Min(factor,Math.Min((area.Width-40)/614f,(area.Height-76)/462f)));
        }
        ClientSize=new Size((int)Math.Round(614*factor),(int)Math.Round(462*factor));
        foreach(Control c in Controls){
            var b=c.Bounds;
            var font=c.Font;
            c.Font=new Font(font.FontFamily,font.SizeInPoints*factor*96/72,font.Style,GraphicsUnit.Pixel);
            c.SetBounds((int)Math.Round(b.X*factor),(int)Math.Round(b.Y*factor),(int)Math.Round(b.Width*factor),(int)Math.Round(b.Height*factor));
        }
        var hint=new ToolTip();
        hint.SetToolTip(dest,dest.Text);
        dest.TextChanged+=delegate{hint.SetToolTip(dest,dest.Text);};
        FormClosed+=delegate{hint.Dispose();};
        ResumeLayout();
        Shown+=delegate{dest.Select(0,0);dest.ScrollToCaret();go.Focus();};
    }
    async void Run(object sender,EventArgs e){
        if(installing)return;
        if(done){Open();return;}
        installing=true;path=dest.Text.Trim();
        bool d=desktop.Checked, m=startMenu.Checked;
        foreach(var c in new Control[]{dest,desktop,startMenu,browse,go,cancel,launch})c.Enabled=false;
        bar.Visible=true;bar.Value=0;
        title.Text="正在安装…";note.Text="正在校验安装包，请稍候。";
        string warnings;
        try{
            warnings=await Task.Run(()=>Installer.Install(path,false,d,m,value=>BeginInvoke(new Action(()=>{
                bar.Value=value;
                note.Text=value<95?"正在安装程序和本地运行环境   "+value+"%":"正在准备快捷方式…";
            }))));
        }catch(Exception ex){
            foreach(var c in new Control[]{dest,desktop,startMenu,browse,go,cancel,launch})c.Enabled=true;
            bar.Visible=false;title.Text="未完成安装";note.Text="请检查位置和磁盘空间。";installing=false;
            MessageBox.Show(this,ex.GetBaseException().Message,"安装遇到问题",MessageBoxButtons.OK,MessageBoxIcon.Warning);return;
        }
        installing=false;done=true;
        if(warnings.Length>0)MessageBox.Show(this,warnings,"已安装到 "+path,MessageBoxButtons.OK,MessageBoxIcon.Information);
        title.Text="已完成安装";explain.Text="从 VibeMotion.exe 启动，卸载工具和使用说明也在此目录。";
        go.Text="打开工作台";go.Enabled=true;
        cancel.Enabled=true;cancel.Text="完成";
        note.Text="双击目录中的「使用说明.html」可以查看操作指南。";
        bar.Visible=false;
        if(launch.Checked)Open();
    }
    void Open(){
        try{
            Process.Start(new ProcessStartInfo(Path.Combine(path,"VibeMotion.exe")){WorkingDirectory=path,UseShellExecute=true});
            Close();
        }catch(Exception ex){MessageBox.Show(this,"已安装，请从应用目录打开 VibeMotion.exe。\n"+ex.Message,"VibeMotion");}
    }
}
