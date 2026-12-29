package com.secureprint.agent;

import java.awt.print.*;

/** The local test queue produces one file. Expand copies into pages in that single spool job. */
final class VirtualPages implements Pageable {
    private final Pageable source;
    private final int first,length,total;
    VirtualPages(Pageable source,String range,int copies) {
        this.source=source;
        int pages=source.getNumberOfPages();
        String[] limits=range.split("-");
        first=range.equals("ALL")?0:Integer.parseInt(limits[0])-1;
        int last=range.equals("ALL")?pages:Integer.parseInt(limits[limits.length-1]);
        if(first<0 || last<=first || last>pages || copies<1) throw new IllegalArgumentException();
        length=last-first;
        total=Math.multiplyExact(length,copies);
    }
    public int getNumberOfPages() { return total; }
    private int page(int i) {
        if(i<0 || i>=total) throw new IndexOutOfBoundsException();
        return first+i%length;
    }
    public PageFormat getPageFormat(int i) { return source.getPageFormat(page(i)); }
    public Printable getPrintable(int i) {
        int mapped=page(i);
        return (graphics,format,index)->source.getPrintable(mapped).print(graphics,format,mapped);
    }
}
