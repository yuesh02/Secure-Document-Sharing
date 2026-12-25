using System;
using System.IO;
using System.Threading;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;

// Exercise the actual service supervisor without installing it or contacting any printer.
// This test-only executable doubles as a child process that accepts a synthetic credential.
internal class ServiceTest
{
    private static int Main(string[] args)
    {
        if (args.Length > 0) {
            if (Environment.GetEnvironmentVariable("SECURE_PRINT_DEVICE_SECRET") != null ||
                Environment.GetEnvironmentVariable("PRINTSHARE_DISPOSABLE") != null ||
                Environment.GetEnvironmentVariable("SECURE_PRINT_API_URL") != "https://localhost:8443" ||
                Array.IndexOf(args,"Test queue") < 0 || Array.IndexOf(args,"--stdin") < 0)
                return 2;
            string value=Console.ReadLine();
            using(var hash=SHA256.Create()) {
                File.AppendAllText("starts.txt",Convert.ToBase64String(hash.ComputeHash(Encoding.ASCII.GetBytes(value)))+"\n");
            }
            if(File.ReadAllLines("starts.txt").Length>1) Thread.Sleep(60000);
            return 0;
        }
        string root=AppDomain.CurrentDomain.BaseDirectory;
        Directory.SetCurrentDirectory(root);
        Directory.CreateDirectory("state");
        File.WriteAllText("java.txt",Assembly.GetExecutingAssembly().Location);
        File.WriteAllText("origin.txt","https://localhost:8443");
        File.WriteAllText("printer.txt","Test queue");
        byte[] bytes=Encoding.ASCII.GetBytes(Guid.NewGuid().ToString("N"));
        File.WriteAllBytes("device.bin",ProtectedData.Protect(bytes,null,DataProtectionScope.LocalMachine));
        var flags=BindingFlags.Instance|BindingFlags.NonPublic;
        var type=typeof(PrintShareService);
        var host=Activator.CreateInstance(type,true);
        Environment.SetEnvironmentVariable("SECURE_PRINT_DEVICE_SECRET","sentinel");
        Environment.SetEnvironmentVariable("PRINTSHARE_DISPOSABLE","1");
        try {
            type.GetMethod("OnStart",flags).Invoke(host,new object[]{new string[0]});
            for(int i=0;i<120;i++) {
                Thread.Sleep(250);
                if(File.Exists("starts.txt") && File.ReadAllLines("starts.txt").Length==2) break;
            }
            string[] rows=File.ReadAllLines("starts.txt");
            using(var hash=SHA256.Create()) {
                if(rows.Length!=2 || rows[0]!=rows[1] || rows[0]!=Convert.ToBase64String(hash.ComputeHash(bytes))) return 3;
            }
        } finally {
            type.GetMethod("OnStop",flags).Invoke(host,null);
        }
        if(type.GetField("child",flags).GetValue(host)!=null) return 4;
        Console.WriteLine("Service supervisor: machine DPAPI, private stdin, child restart and stop passed.");
        return 0;
    }
}
