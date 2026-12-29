using System;
using System.Diagnostics;
using System.IO;
using System.Security.Cryptography;
using System.ServiceProcess;
using System.Text;
using System.Threading;

// Built with the Windows .NET Framework compiler. No shell or interactive desktop is required.
internal sealed class PrintShareService : ServiceBase
{
    private readonly object gate = new object();
    private readonly ManualResetEvent stop = new ManualResetEvent(false);
    private Process child;
    private Thread worker;
    private static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;

    private PrintShareService()
    {
        ServiceName = "PrintShareAgent";
        CanShutdown = true;
    }

    private static void Main(string[] args)
    {
        if (args.Length == 1 && args[0] == "--validate") {
            Console.WriteLine("Windows service host loaded.");
            return;
        }
        Run(new PrintShareService());
    }

    protected override void OnStart(string[] args)
    {
        stop.Reset();
        worker = new Thread(Supervise) { IsBackground = true };
        worker.Start();
    }

    private void Supervise()
    {
        while (!stop.WaitOne(0))
        {
            try { RunAgent(); }
            catch (Exception ex) {
                try { EventLog.WriteEntry("Agent startup failed: " + ex.GetType().Name, EventLogEntryType.Warning); }
                catch { /* Event source may not be registered yet. */ }
            }
            if (!stop.WaitOne(15000)) continue;
            break;
        }
    }

    private static string Read(string file) { return File.ReadAllText(Path.Combine(Root,file)).Trim(); }

    private void RunAgent()
    {
        string printer = Read("printer.txt");
        if (printer.IndexOfAny(new char[]{'"','\r','\n'}) >= 0 || printer.EndsWith("\\")) throw new InvalidDataException();
        Uri api = new Uri(Read("origin.txt"));
        if (api.Scheme != "https") throw new InvalidDataException();
        string data = Path.Combine(Root,"state");
        string temp = Path.Combine(data,"temp");
        Directory.CreateDirectory(temp);
        var info = new ProcessStartInfo(Read("java.txt"),
            "-Dloader.main=com.secureprint.agent.PrintAgent -cp agent.jar org.springframework.boot.loader.launch.PropertiesLauncher \"" +
            printer + "\" --stdin") {
            WorkingDirectory = Root, UseShellExecute = false, RedirectStandardInput = true, CreateNoWindow = true
        };
        foreach(string key in new[]{"SECURE_PRINT_PDF_OUTPUT","PRINTSHARE_DISPOSABLE","SECURE_PRINT_DEVICE_SECRET","JAVA_TOOL_OPTIONS","_JAVA_OPTIONS","JDK_JAVA_OPTIONS"})
            info.EnvironmentVariables.Remove(key);
        info.EnvironmentVariables["SECURE_PRINT_API_URL"] = api.GetLeftPart(UriPartial.Authority);
        info.EnvironmentVariables["SECURE_PRINT_JOURNAL"] = Path.Combine(data,"journal");
        info.EnvironmentVariables["TEMP"] = info.EnvironmentVariables["TMP"] = temp;
        byte[] credential = ProtectedData.Unprotect(File.ReadAllBytes(Path.Combine(Root,"device.bin")),null,DataProtectionScope.LocalMachine);
        try {
            lock(gate) {
                if(stop.WaitOne(0)) return;
                child = Process.Start(info);
                using(var input=child.StandardInput.BaseStream) {
                    input.Write(credential,0,credential.Length);
                    input.WriteByte(10);
                }
            }
        } finally { Array.Clear(credential,0,credential.Length); }
        child.WaitForExit();
        lock(gate) { child.Dispose(); child=null; }
    }

    protected override void OnShutdown() { OnStop(); }
    protected override void OnStop()
    {
        stop.Set();
        lock(gate) {
            if(child!=null && !child.HasExited) {
                try { child.Kill(); } catch(InvalidOperationException) {}
            }
        }
        if(worker!=null) worker.Join(10000);
    }
}
