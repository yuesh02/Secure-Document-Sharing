package com.secureprint.agent;

import java.net.URI;
import java.nio.file.*;
import java.nio.channels.FileChannel;
import java.security.MessageDigest;
import static java.nio.file.StandardOpenOption.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.awt.print.PrinterJob;
import javax.print.*;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.printing.PDFPageable;

public final class PrintAgent {
    public static void main(String[] args) throws Exception {
        if(args.length==0) {
            Arrays.stream(PrintServiceLookup.lookupPrintServices(null,null)).forEach(p->System.out.println(p.getName()));
            return;
        }
        String allowed=args[0];
        URI base=URI.create(Objects.requireNonNull(System.getenv("SECURE_PRINT_API_URL"),"API origin required"));
        boolean local="1".equals(System.getenv("PRINTSHARE_DISPOSABLE")) && "127.0.0.1".equals(base.getHost());
        if(base.getHost()==null || base.getUserInfo()!=null || base.getQuery()!=null || base.getFragment()!=null
                || !(base.getPath().isEmpty() || base.getPath().equals("/"))
                || !("https".equalsIgnoreCase(base.getScheme()) || (local && "http".equals(base.getScheme()))))
            throw new IllegalArgumentException("An HTTPS API origin is required");
        boolean virtual=local && allowed.equals("Microsoft Print to PDF") && System.getenv("SECURE_PRINT_PDF_OUTPUT")!=null;
        if(!virtual && allowed.toLowerCase(Locale.ROOT).matches(".*(print to pdf|xps document|onenote|fax).*"))
            throw new IllegalArgumentException("File printers are restricted to isolated tests");
        String secret=Arrays.asList(args).contains("--stdin")
                ? new java.io.BufferedReader(new java.io.InputStreamReader(System.in, StandardCharsets.US_ASCII)).readLine()
                : System.getenv("SECURE_PRINT_DEVICE_SECRET");
        if(secret==null || secret.isBlank()) throw new IllegalArgumentException("Device secret required");
        var client=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        boolean once=Arrays.asList(args).contains("--once");
        boolean clean=virtual && !(once && Arrays.asList(args).contains("--retain-fixture"));
        String deviceScope=HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest((base+"|"+secret).getBytes(StandardCharsets.UTF_8)));
        Path journal=Path.of(System.getenv().getOrDefault("SECURE_PRINT_JOURNAL",
                Path.of(System.getProperty("user.home"),".printshare","journal").toString()),deviceScope);
        Files.createDirectories(journal);
        try(var channel=FileChannel.open(journal.resolve("agent.lock"),CREATE,WRITE);
            var lock=channel.tryLock()) {
            if(lock==null) throw new IllegalStateException("Agent already running for this workstation");
            try(var entries=Files.newDirectoryStream(journal,"*.pending")) {
                for(Path entry:entries) {
                    UUID job=UUID.fromString(entry.getFileName().toString().replace(".pending",""));
                    if(clean) deleteOutput(job);
                    acknowledge(client,base,secret,job,Files.exists(journal.resolve(job+".submitted")));
                    clearJournal(journal,job);
                }
            }
            run(client,base,secret,allowed,virtual,once,clean,journal,Arrays.asList(args).contains("--report-only"));
        }
    }

    private static void run(HttpClient client,URI base,String secret,String allowed,boolean virtual,
                            boolean once,boolean clean,Path journal,boolean reportOnly) throws Exception {
        var json=new com.fasterxml.jackson.databind.ObjectMapper();
        while(!Thread.currentThread().isInterrupted()) {
            PrintService printer=Arrays.stream(PrintServiceLookup.lookupPrintServices(null,null))
                    .filter(p->p.getName().equals(allowed)).findFirst().orElse(null);
            PrinterProfile profile=PrinterProfile.inspect(printer);
            if(virtual && profile.ready()) profile=new PrinterProfile(true,999,profile.features());
            HttpResponse<byte[]> response;
            try {
                var status=request(base.resolve("/agent/status"),secret).header("Content-Type","application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(Map.of("printer",allowed,"profile",profile)))).build();
                int result=client.send(status,HttpResponse.BodyHandlers.discarding()).statusCode();
                if(result==401 || result==403) throw new IllegalStateException("Device authorization failed");
                if(result!=204 || !profile.ready()){Thread.sleep(5000);continue;}
                if(reportOnly) return;
                response=client.send(request(base.resolve("/agent/claim"),secret).POST(HttpRequest.BodyPublishers.noBody()).build(),HttpResponse.BodyHandlers.ofByteArray());
            } catch(java.io.IOException ex) { Thread.sleep(5000); continue; }
            if(response.statusCode()==204){Thread.sleep(2000);continue;}
            if(response.statusCode()==401 || response.statusCode()==403) throw new IllegalStateException("Device authorization failed");
            if(response.statusCode()!=200){Thread.sleep(5000);continue;}
            UUID job=UUID.fromString(response.headers().firstValue("X-Job-Id").orElseThrow());
            String target=new String(Base64.getDecoder().decode(response.headers().firstValue("X-Printer-B64").orElseThrow()),StandardCharsets.UTF_8);
            mark(journal.resolve(job+".pending"));
            boolean submitted=false;
            try {
                String options=response.headers().firstValue("X-Job-Settings").orElseThrow();
                int copies=Integer.parseInt(response.headers().firstValue("X-Job-Copies").orElseThrow());
                if (copies < 1 || copies > 999) throw new IllegalArgumentException("Invalid copy count");
                long deadline=Long.parseLong(response.headers().firstValue("X-Job-Deadline").orElseThrow());
                String signature=response.headers().firstValue("X-Job-Signature").orElseThrow();
                if(java.time.Instant.now().getEpochSecond()>=deadline ||
                        !JobSignature.valid(signature, JobSignature.sign(secret,job.toString(),target,deadline,copies,options,response.body())))
                    throw new IllegalStateException("Expired or invalid print job");
                if(!allowed.equals(target)) throw new IllegalStateException("Printer does not match workstation configuration");
                try(var pdf=Loader.loadPDF(response.body())) {
                    var spool=PrinterJob.getPrinterJob();
                    spool.setPrintService(printer);
                    spool.setJobName("SecurePrint "+job);
                    if(!profile.accepts(copies,options)) throw new IllegalArgumentException("Unsupported job");
                    spool.setCopies(virtual?1:copies);
                    spool.setPageable(new PDFPageable(pdf));
                    var settings=PrintSettings.attributes(options,pdf.getNumberOfPages(),printer);
                    String directory=System.getenv("SECURE_PRINT_PDF_OUTPUT");
                    if(virtual) {
                        settings.remove(javax.print.attribute.standard.PageRanges.class);
                        var pages=new VirtualPages(new PDFPageable(pdf),options.split("/")[3],copies);
                        spool.setPageable(pages);
                        var output=java.nio.file.Path.of(directory).toAbsolutePath().resolve(job+".pdf");
                        settings.add(new javax.print.attribute.standard.Destination(output.toUri()));
                        spool.print(settings);
                        verifyOutput(output,pages.getNumberOfPages());
                    } else {
                        if(copies>1) settings.add(new javax.print.attribute.standard.Copies(copies));
                        if(printer.getUnsupportedAttributes(DocFlavor.SERVICE_FORMATTED.PAGEABLE,settings)!=null)
                            throw new IllegalArgumentException("Unsupported settings combination");
                        spool.print(settings);
                    }
                    submitted=true;
                }
            } catch(Exception ex){System.err.println("Job "+job+" failed: "+ex.getClass().getSimpleName());}
            finally{Arrays.fill(response.body(),(byte)0);}
            if(submitted) mark(journal.resolve(job+".submitted"));
            if(clean) deleteOutput(job);
            acknowledge(client,base,secret,job,submitted);
            clearJournal(journal,job);
            if(once)return;
        }
    }
    private static void verifyOutput(Path output,int pages) throws Exception {
        for(int attempt=0;attempt<60;attempt++) {
            try(var printed=Loader.loadPDF(output.toFile())) {
                if(printed.getNumberOfPages()==pages) {
                    System.out.println("Virtual queue output verified: "+pages+" page(s).");
                    return;
                }
            } catch(java.io.IOException writing) { /* Windows is still finishing the file. */ }
            Thread.sleep(250);
        }
        throw new java.io.IOException("Could not verify virtual spool output");
    }
    private static void deleteOutput(UUID job) throws Exception {
        Path output=Path.of(System.getenv("SECURE_PRINT_PDF_OUTPUT")).resolve(job+".pdf");
        for(int attempt=0;;attempt++) {
            try { Files.deleteIfExists(output); return; }
            catch(java.io.IOException busy) {
                if(attempt>=60) throw busy;
                Thread.sleep(250);
            }
        }
    }
    private static void mark(Path path) throws Exception {
        try(var file=FileChannel.open(path,CREATE_NEW,WRITE,SYNC)) {
            file.write(java.nio.ByteBuffer.wrap(new byte[]{1}));
            file.force(true);
        }
    }
    private static void clearJournal(Path journal,UUID job) throws Exception {
        Files.delete(journal.resolve(job+".pending"));
        Files.deleteIfExists(journal.resolve(job+".submitted"));
    }
    private static void acknowledge(HttpClient client,URI base,String secret,UUID job,boolean submitted) throws Exception {
            var result=request(base.resolve("/agent/jobs/"+job+"/result"),secret).header("Content-Type","application/json")
                    .POST(HttpRequest.BodyPublishers.ofString("{\"submitted\":"+submitted+"}")).build();
            while(true) {
                try {
                    int status=client.send(result,HttpResponse.BodyHandlers.discarding()).statusCode();
                    if(status/100==2 || status==409)return;
                    if(status/100==4 && status!=408 && status!=429)throw new IllegalStateException("Job result refused: "+status);
                } catch(java.io.IOException ex){System.err.println("Retrying job acknowledgement");}
                Thread.sleep(3000);
            }
    }
    private static HttpRequest.Builder request(URI uri,String secret){
        return HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(60)).header("X-Device-Secret",secret);
    }
}
