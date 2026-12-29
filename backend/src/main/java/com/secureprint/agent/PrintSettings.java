package com.secureprint.agent;

import javax.print.PrintService;
import javax.print.attribute.*;
import javax.print.attribute.standard.*;

public final class PrintSettings {
    public static final String DEFAULT="DEFAULT/DEFAULT/DEFAULT/ALL";
    public static final String FORMAT="(DEFAULT|MONO|COLOR)/(DEFAULT|SIMPLEX|DUPLEX)/(DEFAULT|A4|A3|LETTER)/(ALL|[1-9][0-9]{0,4}(-[1-9][0-9]{0,4})?)";
    private PrintSettings() {}
    public static String normalize(String settings) { return settings==null ? DEFAULT : settings; }
    public static PrintRequestAttributeSet attributes(String settings, int pages, PrintService printer) {
        if (!settings.matches(FORMAT)) throw new IllegalArgumentException("Invalid print settings");
        String[] fields=settings.split("/");
        var attrs=new HashPrintRequestAttributeSet();
        if (!fields[0].equals("DEFAULT")) attrs.add(fields[0].equals("COLOR")?Chromaticity.COLOR:Chromaticity.MONOCHROME);
        if (!fields[1].equals("DEFAULT")) attrs.add(fields[1].equals("DUPLEX")?Sides.DUPLEX:Sides.ONE_SIDED);
        if (!fields[2].equals("DEFAULT")) attrs.add(switch(fields[2]) {
            case "A4" -> MediaSizeName.ISO_A4; case "A3" -> MediaSizeName.ISO_A3; default -> MediaSizeName.NA_LETTER;
        });
        if (!fields[3].equals("ALL")) {
            String[] range=fields[3].split("-");
            int first=Integer.parseInt(range[0]), last=Integer.parseInt(range[range.length-1]);
            if(first>last || last>pages) throw new IllegalArgumentException("Range outside document");
            attrs.add(new PageRanges(first,last));
        }
        if(printer.getUnsupportedAttributes(javax.print.DocFlavor.SERVICE_FORMATTED.PAGEABLE,attrs)!=null)
            throw new IllegalArgumentException("Printer does not support requested settings");
        return attrs;
    }
}
