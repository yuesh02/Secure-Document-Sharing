package com.secureprint.service;

import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.zip.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

final class OfficeConversion {
    static final String MIME="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    private static final Semaphore slots=new Semaphore(2);
    static void validate(byte[] bytes) throws IOException {
        boolean document=false, types=false;
        int count=0,total=0;
        byte[] buffer=new byte[8192];
        try(var zip=new ZipInputStream(new ByteArrayInputStream(bytes))) {
            for(ZipEntry e;(e=zip.getNextEntry())!=null;) {
                if(++count>2000)throw new IOException("Too many archive entries");
                String name=e.getName();
                if(name.equals("word/document.xml"))document=true;
                if(name.equals("[Content_Types].xml"))types=true;
                if(name.toLowerCase(Locale.ROOT).endsWith("vbaproject.bin"))throw new IOException("Macro-enabled file");
                for(int n;(n=zip.read(buffer))!=-1;) {
                    total+=n;
                    if(total>50000000)throw new IOException("Expanded document exceeds limit");
                }
            }
        }
        if(!document || !types)throw new IOException("Invalid Word document");
    }
    static byte[] convert(byte[] bytes) throws IOException {
        validate(bytes);
        if(!slots.tryAcquire())throw unavailable();
        Process process=null;
        var workers=Executors.newFixedThreadPool(2);
        try {
            String endpoint=System.getenv("SECUREPRINT_CONVERTER_URL");
            if(endpoint==null && System.getenv("CONVERTER_HOSTPORT")!=null) endpoint="http://"+System.getenv("CONVERTER_HOSTPORT")+"/convert";
            if(endpoint!=null && !endpoint.isBlank()) {
                var connection=(java.net.HttpURLConnection)java.net.URI.create(endpoint).toURL().openConnection();
                try {
                    connection.setInstanceFollowRedirects(false);
                    connection.setConnectTimeout(5000);
                    connection.setReadTimeout(65000);
                    connection.setRequestMethod("POST");
                    connection.setDoOutput(true);
                    connection.setFixedLengthStreamingMode(bytes.length);
                    try(var stream=connection.getOutputStream()){stream.write(bytes);}
                    if(connection.getResponseCode()==422) throw new IllegalArgumentException("Invalid office document");
                    if(connection.getResponseCode()!=200) throw unavailable();
                    try(var stream=connection.getInputStream()){
                        byte[] result=stream.readNBytes(33554433);
                        if(result.length>33554432 || !PrintableDocument.isPdf(result)) throw unavailable();
                        return result;
                    }
                } finally {connection.disconnect();}
            }
            ProcessBuilder converter=new ProcessBuilder("docker","run","--pull=never","--rm","-i","--network=none","--read-only",
                    "--cap-drop=ALL","--security-opt=no-new-privileges","--memory=640m","--cpus=1","--pids-limit=96",
                    "--tmpfs","/tmp:rw,noexec,nosuid,nodev,size=192m,mode=1777","secureprint-converter:local")
                    ;
            if ("wsl".equals(System.getenv("SECUREPRINT_CONVERTER"))) {
                converter = new ProcessBuilder("wsl.exe", "-d", "Ubuntu", "--cd", System.getProperty("user.dir"), "--", "/bin/sh", "converter/wsl-run.sh");
            }
            process = converter.redirectError(ProcessBuilder.Redirect.DISCARD).start();
            final Process running=process;
            var input=workers.submit(()->{try(var stream=running.getOutputStream()){stream.write(bytes);}return true;});
            var output=workers.submit(()->{try(var stream=running.getInputStream()){return stream.readNBytes(33554433);}});
            if(!process.waitFor(65,TimeUnit.SECONDS))throw unavailable();
            if(process.exitValue()==125 || process.exitValue()==126 || process.exitValue()==127)throw unavailable();
            if(process.exitValue()!=0)throw new IOException("Office conversion failed");
            input.get(2,TimeUnit.SECONDS);
            byte[] result=output.get(2,TimeUnit.SECONDS);
            if(result.length>33554432 || !PrintableDocument.isPdf(result))throw new IOException("Invalid conversion result");
            return result;
        } catch(InterruptedException e){Thread.currentThread().interrupt();throw unavailable();}
        catch(ExecutionException | TimeoutException e){throw unavailable();}
        catch(IOException e){if(process==null)throw unavailable();throw e;}
        finally {if(process!=null && process.isAlive())process.destroyForcibly();workers.shutdownNow();slots.release();}
    }
    private static ResponseStatusException unavailable(){
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Local DOCX converter unavailable or busy");
    }
}
