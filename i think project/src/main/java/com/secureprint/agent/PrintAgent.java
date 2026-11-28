package com.secureprint.agent;

import java.net.URI;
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
        PrintService printer=Arrays.stream(PrintServiceLookup.lookupPrintServices(null,null))
                .filter(p->p.getName().equals(allowed)).findFirst().orElseThrow(()->new IllegalArgumentException("Unknown local printer"));
        String secret=Objects.requireNonNull(System.getenv("SECURE_PRINT_DEVICE_SECRET"),"Device secret required");
        var client=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        URI base=URI.create(System.getenv().getOrDefault("SECURE_PRINT_API_URL","http://127.0.0.1:8080"));
        boolean local=List.of("127.0.0.1","localhost","[::1]").contains(base.getHost());
        if (!"https".equalsIgnoreCase(base.getScheme()) && !(local && "http".equalsIgnoreCase(base.getScheme())))
            throw new IllegalArgumentException("Remote agents require an HTTPS API URL");
        boolean once=args.length>1 && args[1].equals("--once");
        while(!Thread.currentThread().isInterrupted()) {
            HttpResponse<byte[]> response;
            try {
                response=client.send(request(base.resolve("/agent/claim"),secret).POST(HttpRequest.BodyPublishers.noBody()).build(),HttpResponse.BodyHandlers.ofByteArray());
            } catch(java.io.IOException ex) { Thread.sleep(5000); continue; }
            if(response.statusCode()==204){Thread.sleep(2000);continue;}
            if(response.statusCode()==401 || response.statusCode()==403) throw new IllegalStateException("Device authorization failed");
            if(response.statusCode()!=200){Thread.sleep(5000);continue;}
            UUID job=UUID.fromString(response.headers().firstValue("X-Job-Id").orElseThrow());
            String target=new String(Base64.getDecoder().decode(response.headers().firstValue("X-Printer-B64").orElseThrow()),StandardCharsets.UTF_8);
            boolean submitted=false;
            try {
                long deadline=Long.parseLong(response.headers().firstValue("X-Job-Deadline").orElseThrow());
                String signature=response.headers().firstValue("X-Job-Signature").orElseThrow();
                if(java.time.Instant.now().getEpochSecond()>=deadline ||
                        !JobSignature.valid(signature, JobSignature.sign(secret,job.toString(),target,deadline,response.body())))
                    throw new IllegalStateException("Expired or invalid print job");
                if(!allowed.equals(target)) throw new IllegalStateException("Printer does not match workstation configuration");
                try(var pdf=Loader.loadPDF(response.body())) {
                    var spool=PrinterJob.getPrinterJob();
                    spool.setPrintService(printer);
                    spool.setJobName("SecurePrint "+job);
                    spool.setCopies(1);
                    spool.setPageable(new PDFPageable(pdf));
                    String directory=System.getenv("SECURE_PRINT_PDF_OUTPUT");
                    if(directory!=null && allowed.equals("Microsoft Print to PDF")) {
                        var output=java.nio.file.Path.of(directory).toAbsolutePath().resolve(job+".pdf");
                        var settings=new javax.print.attribute.HashPrintRequestAttributeSet();
                        settings.add(new javax.print.attribute.standard.Destination(output.toUri()));
                        spool.print(settings);
                    } else { spool.print(); }
                    submitted=true;
                }
            } catch(Exception ex){System.err.println("Job "+job+" failed: "+ex.getClass().getSimpleName());}
            finally{Arrays.fill(response.body(),(byte)0);}
            var result=request(base.resolve("/agent/jobs/"+job+"/result"),secret).header("Content-Type","application/json")
                    .POST(HttpRequest.BodyPublishers.ofString("{\"submitted\":"+submitted+"}")).build();
            while(true) {
                try {
                    int status=client.send(result,HttpResponse.BodyHandlers.discarding()).statusCode();
                    if(status/100==2)break;
                    if(status/100==4)throw new IllegalStateException("Job result refused: "+status);
                } catch(java.io.IOException ex){System.err.println("Retrying job acknowledgement");}
                Thread.sleep(3000);
            }
            if(once)return;
        }
    }
    private static HttpRequest.Builder request(URI uri,String secret){
        return HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(60)).header("X-Device-Secret",secret);
    }
}
