package com.secureprint.agent;

import java.awt.print.*;
import java.util.Set;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PrinterProfileTest {
    @Test void disconnectedPrinterCannotClaimAnything() {
        assertFalse(PrinterProfile.inspect(null).accepts(1,null));
    }

    @Test void supportedFeaturesAreEnforced() {
        var p=new PrinterProfile(true,2,Set.of("COLOR","SIMPLEX","A4","RANGE"));
        assertEquals(p,PrinterProfile.from(true,2,p.encoded()));
        assertTrue(p.accepts(2,"COLOR/SIMPLEX/A4/1-3"));
        assertFalse(p.accepts(3,null));
        assertFalse(p.accepts(0,null));
        assertFalse(p.accepts(1,"COLOR/DUPLEX/A4/1"));
        assertFalse(p.accepts(1,"MONO/SIMPLEX/A4/1"));
        assertFalse(p.accepts(1,"COLOR/SIMPLEX/A3/1"));
        assertFalse(p.accepts(1,"COLOR/SIMPLEX/A4/4-1"));
    }

    @Test void defaultsOnlyQueueDoesNotAdvertiseRanges() {
        var p=PrinterProfile.from(true,1,"");
        assertTrue(p.accepts(1,null));
        assertFalse(p.accepts(1,"DEFAULT/DEFAULT/DEFAULT/1"));
    }

    @Test void rejectInvalidProfiles() {
        assertThrows(IllegalArgumentException.class,()->PrinterProfile.from(true,0,""));
        assertThrows(IllegalArgumentException.class,()->PrinterProfile.from(true,1,"EXPORT"));
    }

    @Test void virtualCopyOrderUsesOnlySelectedPages() {
        var original=mock(Pageable.class);
        when(original.getNumberOfPages()).thenReturn(5);
        var pages=new VirtualPages(original,"2-3",2);
        assertEquals(4,pages.getNumberOfPages());
        for(int i=0;i<4;i++) pages.getPageFormat(i);
        var order=inOrder(original);
        order.verify(original).getPageFormat(1);
        order.verify(original).getPageFormat(2);
        order.verify(original).getPageFormat(1);
        order.verify(original).getPageFormat(2);
        assertThrows(IndexOutOfBoundsException.class,()->pages.getPageFormat(4));
        assertThrows(IllegalArgumentException.class,()->new VirtualPages(original,"4-6",1));
    }
}
