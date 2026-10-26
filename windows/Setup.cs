using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Drawing;
using System.Diagnostics;
using System.Reflection;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Win32;
[assembly:AssemblyTitle("리릭 뮤직 설치")]
[assembly:AssemblyVersion("1.2.2.0")]
partial class Setup {
 const string AppId="LyricMusic.Desktop.2026";
 const string RegKey=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\LyricMusic";
 static string DefaultRoot=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","LyricMusic");
 static string[] args; static bool quiet; static Form form; static ProgressBar progress; static Label status; static Button action;
 static string Quote(string text){return "\""+text+"\"";}
 static string Option(string key,string fallback){var item=args.FirstOrDefault(x=>x.StartsWith(key+"=",StringComparison.OrdinalIgnoreCase));return item==null?fallback:item.Substring(key.Length+1);}
 [STAThread] static void Main(string[] input){
  args=input;quiet=args.Contains("/quiet");Application.EnableVisualStyles();
  bool remove=args.Length>0&&args[0]=="/remove";
  if(remove){string target=Path.GetFullPath(args[1]);int pid=int.Parse(args[2]);try{Process.GetProcessById(pid).WaitForExit(20000);}catch{}RunUI(target,true);return;}
#if UNINSTALLER
  if(MessageBox.Show("리릭 뮤직 프로그램을 제거할까요?\n제작 영상과 작업 데이터는 보존합니다.","리릭 뮤직 제거",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return;
  string copy=Path.Combine(Path.GetTempPath(),"LyricMusic-Uninstall-"+Guid.NewGuid().ToString("N")+".exe");File.Copy(Application.ExecutablePath,copy);
  Process.Start(new ProcessStartInfo(copy,"/remove "+Quote(AppDomain.CurrentDomain.BaseDirectory)+" "+Process.GetCurrentProcess().Id){UseShellExecute=false});
#else
  RunUI(Path.GetFullPath(Option("/dir",DefaultRoot)),false);
#endif
 }
 static void RunUI(string root,bool remove){
  if(quiet){try{if(remove)Uninstall(root);else Install(root);Environment.ExitCode=0;}catch(Exception e){Console.Error.WriteLine(e.Message);File.WriteAllText(Path.Combine(Path.GetTempPath(),"LyricMusic-setup-error.txt"),e.ToString());Environment.ExitCode=1;}return;}
  form=new Form{Text=remove?"리릭 뮤직 제거":"리릭 뮤직 설치",ClientSize=new Size(560,290),StartPosition=FormStartPosition.CenterScreen,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,Font=new Font("맑은 고딕",10),BackColor=Color.FromArgb(246,247,242)};
  form.Controls.Add(new Label{Text="리릭 뮤직",Font=new Font("맑은 고딕",25,FontStyle.Bold),AutoSize=true,Location=new Point(28,22)});
  status=new Label{Text=remove?"프로그램을 제거하고 사용자 영상은 보존합니다.":"설치 후 바탕화면 아이콘으로 바로 시작하세요.\nNode.js · 영상 도구 · 화면 브라우저가 포함돼 있습니다.",Location=new Point(30,88),Size=new Size(500,56)};form.Controls.Add(status);
  form.Controls.Add(new Label{Text=root,Location=new Point(30,151),Size=new Size(500,40),ForeColor=Color.DimGray});
  progress=new ProgressBar{Location=new Point(30,205),Size=new Size(350,18)};form.Controls.Add(progress);
  action=new Button{Text=remove?"제거":"설치",Location=new Point(405,198),Size=new Size(120,36)};form.Controls.Add(action);
  bool working=false,complete=false;form.FormClosing+=(s,e)=>{if(working)e.Cancel=true;};
  action.Click+=async(s,e)=>{if(complete){form.Close();return;}action.Enabled=false;working=true;try{await Task.Run(()=>{if(remove)Uninstall(root);else Install(root);});working=false;complete=true;status.Text=remove?"제거했습니다. 사용자 영상과 작업 데이터는 남겨두었습니다.":"설치를 마쳤습니다. 바탕화면의 리릭 뮤직 아이콘을 눌러 시작하세요.";action.Text="닫기";action.Enabled=true;}catch(Exception error){working=false;MessageBox.Show(error.Message,"설치 오류",MessageBoxButtons.OK,MessageBoxIcon.Error);action.Enabled=true;}};
  Application.Run(form);
 }
 static void Report(int value){if(progress!=null)progress.BeginInvoke((Action)(()=>progress.Value=Math.Min(100,value)));}
 static void SafeDirectory(string path){string cursor=Path.GetFullPath(path);while(!String.IsNullOrEmpty(cursor)){if(Directory.Exists(cursor)&&(File.GetAttributes(cursor)&FileAttributes.ReparsePoint)!=0)throw new Exception("연결 폴더에는 설치하거나 제거하지 않습니다: "+cursor);cursor=Path.GetDirectoryName(cursor);}}
 static string Inside(string root,string relative){if(String.IsNullOrWhiteSpace(relative)||Path.IsPathRooted(relative))throw new Exception("잘못된 파일 경로입니다.");string full=Path.GetFullPath(Path.Combine(root,relative));if(!full.StartsWith(root.TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new Exception("설치 범위 밖의 경로입니다.");SafeDirectory(Path.GetDirectoryName(full));if(File.Exists(full)&&(File.GetAttributes(full)&FileAttributes.ReparsePoint)!=0)throw new Exception("연결 파일을 변경하지 않습니다.");return full;}
 static void CheckRunning(string root){string marker=Path.Combine(root,".running");if(File.Exists(marker))try{using(File.Open(marker,FileMode.Open,FileAccess.ReadWrite,FileShare.None)) {}}catch{throw new Exception("리릭 뮤직을 종료한 후 다시 실행해주세요.");}}
 static void Install(string root){
#if !UNINSTALLER
  if(!Environment.Is64BitOperatingSystem)throw new Exception("Windows 10/11 64비트가 필요합니다.");
  SafeDirectory(root);if(root==Path.GetPathRoot(root))throw new Exception("드라이브 루트에는 설치할 수 없습니다.");
  string marker=Path.Combine(root,"app-id.txt");
  if(Directory.Exists(root)&&Directory.EnumerateFileSystemEntries(root).Any()&&(!File.Exists(marker)||File.ReadAllText(marker)!=AppId))throw new Exception("다른 파일이 있는 폴더에는 설치하지 않습니다.");
  CheckRunning(root);Directory.CreateDirectory(root);
  using(Stream resource=Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip")){
   using(var sha=SHA256.Create()){string actual=BitConverter.ToString(sha.ComputeHash(resource)).Replace("-","");if(actual!=PayloadHash)throw new Exception("설치 데이터 무결성 검사에 실패했습니다.");}resource.Position=0;
   using(var zip=new ZipArchive(resource,ZipArchiveMode.Read)){
    int total=zip.Entries.Count,index=0;foreach(var entry in zip.Entries){string file=Inside(root,entry.FullName);if(entry.FullName.EndsWith("/")){Directory.CreateDirectory(file);continue;}Directory.CreateDirectory(Path.GetDirectoryName(file));using(var source=entry.Open())using(var output=new FileStream(file,FileMode.Create,FileAccess.Write,FileShare.None)){source.CopyTo(output);}Report(++index*95/total);}
   }
  }
  File.WriteAllText(marker,AppId);
  if(!args.Contains("/noshortcuts")){Shortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"리릭 뮤직.lnk"),root);string menu=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"리릭 뮤직");Directory.CreateDirectory(menu);Shortcut(Path.Combine(menu,"리릭 뮤직.lnk"),root);}
  if(!args.Contains("/noregistry"))using(var key=Registry.CurrentUser.CreateSubKey(RegKey)){key.SetValue("DisplayName","리릭 뮤직");key.SetValue("DisplayVersion","1.2.2");key.SetValue("Publisher","Lyric Music");key.SetValue("InstallLocation",root);key.SetValue("DisplayIcon",Path.Combine(root,"LyricMusic.exe"));key.SetValue("UninstallString",Quote(Path.Combine(root,"Uninstall.exe")));key.SetValue("NoModify",1);key.SetValue("NoRepair",1);}
  Report(100);
#endif
 }
 static void Shortcut(string file,string root){Type type=Type.GetTypeFromProgID("WScript.Shell");object shell=Activator.CreateInstance(type);object shortcut=type.InvokeMember("CreateShortcut",BindingFlags.InvokeMethod,null,shell,new object[]{file});Type link=shortcut.GetType();link.InvokeMember("TargetPath",BindingFlags.SetProperty,null,shortcut,new object[]{Path.Combine(root,"LyricMusic.exe")});link.InvokeMember("WorkingDirectory",BindingFlags.SetProperty,null,shortcut,new object[]{root});link.InvokeMember("IconLocation",BindingFlags.SetProperty,null,shortcut,new object[]{Path.Combine(root,"LyricMusic.exe")+",0"});link.InvokeMember("Save",BindingFlags.InvokeMethod,null,shortcut,null);System.Runtime.InteropServices.Marshal.FinalReleaseComObject(shortcut);System.Runtime.InteropServices.Marshal.FinalReleaseComObject(shell);}
 static void RemoveShortcut(string file,string root){if(!File.Exists(file))return;Type type=Type.GetTypeFromProgID("WScript.Shell");object shell=Activator.CreateInstance(type);object link=type.InvokeMember("CreateShortcut",BindingFlags.InvokeMethod,null,shell,new object[]{file});string target=(string)link.GetType().InvokeMember("TargetPath",BindingFlags.GetProperty,null,link,null);System.Runtime.InteropServices.Marshal.FinalReleaseComObject(link);System.Runtime.InteropServices.Marshal.FinalReleaseComObject(shell);if(String.Equals(target,Path.Combine(root,"LyricMusic.exe"),StringComparison.OrdinalIgnoreCase))File.Delete(file);}
 static void Uninstall(string root){
  SafeDirectory(root);if(File.ReadAllText(Path.Combine(root,"app-id.txt"))!=AppId)throw new Exception("리릭 뮤직 설치 폴더가 아닙니다.");CheckRunning(root);
  var files=File.ReadAllLines(Path.Combine(root,"installed-files.txt"));int index=0;
  foreach(string name in files){string file=Inside(root,name);if(name!="app-id.txt"&&File.Exists(file))File.Delete(file);Report(++index*95/Math.Max(1,files.Length));}
  RemoveShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"리릭 뮤직.lnk"),root);RemoveShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"리릭 뮤직","리릭 뮤직.lnk"),root);
  using(var key=Registry.CurrentUser.OpenSubKey(RegKey)){if(key!=null&&String.Equals((string)key.GetValue("InstallLocation"),root,StringComparison.OrdinalIgnoreCase)){key.Close();Registry.CurrentUser.DeleteSubKey(RegKey);}}
  // Preserve the identity marker alongside user data so a later reinstall is allowed.
  File.Delete(Path.Combine(root,"installed-files.txt"));if(File.Exists(Path.Combine(root,".running")))File.Delete(Path.Combine(root,".running"));
  // Only empty directories from the installed manifest are removed. Generated media stays.
  foreach(string directory in files.Select(x=>Path.GetDirectoryName(Inside(root,x))).Distinct().OrderByDescending(x=>x.Length)){
   string current=directory;while(current!=root&&Directory.Exists(current)&&!Directory.EnumerateFileSystemEntries(current).Any()){Directory.Delete(current);current=Path.GetDirectoryName(current);}
  }
  Report(100);
 }
}
