package com.secureprint.agent;

import java.util.*;
import javax.print.*;
import javax.print.attribute.standard.*;

public record PrinterProfile(boolean ready,int maxCopies,Set<String> features) {
    private static final Set<String> OPTIONS=Set.of("COLOR","MONO","DUPLEX","SIMPLEX","A4","A3","LETTER","RANGE");
    public PrinterProfile {
        features=Set.copyOf(features);
        if(maxCopies<1 || maxCopies>999 || !OPTIONS.containsAll(features)) throw new IllegalArgumentException("Invalid printer profile");
    }
    public static PrinterProfile unavailable() { return new PrinterProfile(false,1,Set.of()); }
    public String encoded() { return String.join(",",new TreeSet<>(features)); }
    public static PrinterProfile from(boolean ready,int max,String csv) {
        return new PrinterProfile(ready,max,csv.isBlank()?Set.of():Set.of(csv.split(",")));
    }
    public boolean accepts(int copies,String settings) {
        if(!ready || copies<1 || copies>maxCopies) return false;
        String normalized=PrintSettings.normalize(settings);
        if(!normalized.matches(PrintSettings.FORMAT)) return false;
        String[] fields=normalized.split("/");
        for(int i=0;i<3;i++) if(!fields[i].equals("DEFAULT") && !features.contains(fields[i])) return false;
        if(fields[3].equals("ALL")) return true;
        String[] range=fields[3].split("-");
        return features.contains("RANGE") && (range.length==1 || Integer.parseInt(range[0])<=Integer.parseInt(range[1]));
    }
    public static PrinterProfile inspect(PrintService printer) {
        if(printer==null) return unavailable();
        try {
            if(PrinterIsAcceptingJobs.NOT_ACCEPTING_JOBS.equals(printer.getAttribute(PrinterIsAcceptingJobs.class))
                || PrinterState.STOPPED.equals(printer.getAttribute(PrinterState.class))) return unavailable();
            var reasons=printer.getAttribute(PrinterStateReasons.class);
            if(reasons!=null && reasons.containsValue(Severity.ERROR)) return unavailable();
            var features=new HashSet<String>();
            for(String opt:OPTIONS) {
                String setting=switch(opt) {
                    case "COLOR","MONO" -> opt+"/DEFAULT/DEFAULT/ALL";
                    case "SIMPLEX","DUPLEX" -> "DEFAULT/"+opt+"/DEFAULT/ALL";
                    case "RANGE" -> "DEFAULT/DEFAULT/DEFAULT/1";
                    default -> "DEFAULT/DEFAULT/"+opt+"/ALL";
                };
                try { PrintSettings.attributes(setting,1,printer); features.add(opt); }
                catch(IllegalArgumentException unsupported) { /* Omit options the driver rejects. */ }
            }
            int max=1;
            var values=printer.getSupportedAttributeValues(Copies.class,DocFlavor.SERVICE_FORMATTED.PAGEABLE,null);
            if(values instanceof CopiesSupported supported) while(max<999 && supported.contains(max+1)) max++;
            return new PrinterProfile(true,max,features);
        } catch(RuntimeException unavailable) { return unavailable(); }
    }
}
