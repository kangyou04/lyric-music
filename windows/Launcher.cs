using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Threading;
using System.Windows.Forms;
using System.Text.RegularExpressions;
[assembly:System.Reflection.AssemblyTitle("리릭 뮤직")]
[assembly:System.Reflection.AssemblyVersion("1.3.0.0")]
class Launcher {
 static Process server, browser; static NotifyIcon tray; static bool closing; static string root=AppDomain.CurrentDomain.BaseDirectory;
 static string Quote(string value){return "\""+value+"\"";}
 static ProcessStartInfo Info(string file,string args){return new ProcessStartInfo(file,args){UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=root};}
 internal static string FindUiBrowser(string bundled){
  string[] bases={Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)};
  foreach(string relative in new[]{@"Google\Chrome\Application\chrome.exe",@"Microsoft\Edge\Application\msedge.exe"})
   foreach(string directory in bases){string candidate=Path.Combine(directory,relative);if(File.Exists(candidate))return candidate;}
  return bundled;
 }
 [STAThread] static void Main(){
  bool first; using(var gate=new Mutex(true,"Local\\LyricMusicDesktop",out first)) {
   if(!first){MessageBox.Show("리릭 뮤직이 이미 실행 중입니다. 열려 있는 리릭 뮤직 창을 확인하세요.","리릭 뮤직");return;}
   Application.EnableVisualStyles();
   try {
    using(var running=new FileStream(Path.Combine(root,".running"),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None)) {
     string bundledUiBrowser=Path.Combine(root,"runtime","browser","chrome-win64","chrome.exe");
     string headless=Path.Combine(root,"runtime","headless","chrome-headless-shell-win64","chrome-headless-shell.exe");
     string renderBrowser=File.Exists(headless)?headless:bundledUiBrowser;
     string uiBrowser=FindUiBrowser(bundledUiBrowser);
     string media=Path.Combine(root,"runtime","media","ffmpeg-n9.0-latest-win64-lgpl-shared-9.0","bin");
     var info=Info(Path.Combine(root,"runtime","node.exe"),Quote(Path.Combine(root,"app","scripts","ui-server.mjs")));
     info.WorkingDirectory=Path.Combine(root,"app");info.RedirectStandardInput=true;info.RedirectStandardOutput=true;info.RedirectStandardError=true;
     info.EnvironmentVariables["MUSICSTEP_PORT"]="0";info.EnvironmentVariables["MUSICSTEP_DESKTOP"]="1";
     info.EnvironmentVariables["MUSICSTEP_BROWSER"]=renderBrowser;info.EnvironmentVariables["MUSICSTEP_FFMPEG"]=Path.Combine(media,"ffmpeg.exe");info.EnvironmentVariables["MUSICSTEP_FFPROBE"]=Path.Combine(media,"ffprobe.exe");
     string url=null,error="";var ready=new ManualResetEventSlim(false);
     server=new Process{StartInfo=info};server.OutputDataReceived+=(s,e)=>{if(e.Data!=null){var match=Regex.Match(e.Data,@"http://127\.0\.0\.1:\d+");if(match.Success){url=match.Value;ready.Set();}}};
     server.ErrorDataReceived+=(s,e)=>{if(e.Data!=null)error=e.Data;};server.Start();server.BeginOutputReadLine();server.BeginErrorReadLine();
     if(!ready.Wait(30000))throw new Exception("화면 서버를 시작하지 못했습니다. "+error);
     Directory.CreateDirectory(Path.Combine(root,"app","output"));
     tray=new NotifyIcon{Text="리릭 뮤직",Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath),Visible=true};
     var menu=new ContextMenuStrip();menu.Items.Add("영상 저장 폴더",null,(s,e)=>Process.Start("explorer.exe",Quote(Path.Combine(root,"app","output"))));menu.Items.Add("리릭 뮤직 종료",null,(s,e)=>Exit());tray.ContextMenuStrip=menu;
     string profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LyricMusic",uiBrowser==bundledUiBrowser?"browser-profile":"browser-profile-standard");
     browser=Process.Start(Info(uiBrowser,"--app="+url+" --user-data-dir="+Quote(profile)+" --no-first-run --no-default-browser-check --disable-background-mode --disable-background-networking --force-renderer-accessibility"));
     var timer=new System.Windows.Forms.Timer{Interval=1000};timer.Tick+=(s,e)=>{if(server.HasExited||browser.HasExited)Exit();};timer.Start();Application.Run();timer.Dispose();
    }
   }catch(Exception error){MessageBox.Show(error.Message,"리릭 뮤직 실행 오류",MessageBoxButtons.OK,MessageBoxIcon.Error);}
   finally{if(tray!=null)tray.Dispose();Shutdown();}
  }
 }
 static void Shutdown(){try{if(server!=null&&!server.HasExited){server.StandardInput.WriteLine("quit");server.StandardInput.Flush();server.WaitForExit(20000);}}catch{}}
 static void Exit(){if(closing)return;closing=true;if(browser!=null&&!browser.HasExited)browser.CloseMainWindow();Shutdown();Application.Exit();}
}
