package com.secureprint.service;

import java.io.ByteArrayOutputStream;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class PrintOutputTest {
    @Test void printPagesHaveNoAddedTextAndSurviveSourceCleanup() throws Exception {
        byte[] source;
        try (PDDocument document = new PDDocument(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            document.addPage(new PDPage());
            document.addPage(new PDPage());
            document.save(output);
            source = output.toByteArray();
        }
        byte[] printable = PrintableDocument.forPrint(source);
        java.util.Arrays.fill(source, (byte) 0);
        try (PDDocument document = Loader.loadPDF(printable)) {
            String text = new PDFTextStripper().getText(document);
            assertEquals(2, document.getNumberOfPages());
            assertTrue(text.isBlank());
        }
    }
}
