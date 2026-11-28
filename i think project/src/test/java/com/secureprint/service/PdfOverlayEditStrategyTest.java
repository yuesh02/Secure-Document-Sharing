package com.secureprint.service;

import com.secureprint.dto.OverlayRequest;
import java.io.ByteArrayOutputStream;
import java.util.List;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class PdfOverlayEditStrategyTest {
    @Test void appliesOverlayWithoutChangingPageCount() throws Exception {
        byte[] source;
        try (PDDocument document = new PDDocument(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            document.addPage(new PDPage());
            document.save(output);
            source = output.toByteArray();
        }
        byte[] edited = new PdfOverlayEditStrategy().apply(source,
                List.of(new OverlayRequest(1, 50f, 50f, "Edited", 12f)));
        try (PDDocument document = Loader.loadPDF(edited)) {
            assertEquals(1, document.getNumberOfPages());
            assertTrue(new PDFTextStripper().getText(document).contains("Edited"));
        }
    }

    @Test void editsNamedFormFieldAndPreservesOriginal() throws Exception {
        byte[] original;
        try (var pdf = new PDDocument(); var output = new ByteArrayOutputStream()) {
            var page = new PDPage();
            pdf.addPage(page);
            var form = new org.apache.pdfbox.pdmodel.interactive.form.PDAcroForm(pdf);
            pdf.getDocumentCatalog().setAcroForm(form);
            var resources = new PDResources();
            resources.put(org.apache.pdfbox.cos.COSName.getPDFName("Helv"),
                    new org.apache.pdfbox.pdmodel.font.PDType1Font(org.apache.pdfbox.pdmodel.font.Standard14Fonts.FontName.HELVETICA));
            form.setDefaultResources(resources);
            form.setDefaultAppearance("/Helv 12 Tf 0 g");
            var field = new org.apache.pdfbox.pdmodel.interactive.form.PDTextField(form);
            field.setPartialName("Customer");
            form.getFields().add(field);
            var widget = field.getWidgets().get(0);
            widget.setRectangle(new org.apache.pdfbox.pdmodel.common.PDRectangle(20, 20, 200, 30));
            widget.setPage(page);
            page.getAnnotations().add(widget);
            field.setValue("Original");
            pdf.save(output);
            original = output.toByteArray();
        }
        var change = new OverlayRequest(1, 0f, 0f, "Updated", 12f, "Customer");
        byte[] edited = new PdfOverlayEditStrategy().apply(original, List.of(change));
        try (var before = Loader.loadPDF(original); var after = Loader.loadPDF(edited)) {
            assertEquals("Original", before.getDocumentCatalog().getAcroForm().getField("Customer").getValueAsString());
            assertEquals("Updated", after.getDocumentCatalog().getAcroForm().getField("Customer").getValueAsString());
        }
    }

    @Test void rejectsOverlayOutsidePageRange() throws Exception {
        byte[] source;
        try (PDDocument document = new PDDocument(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            document.addPage(new PDPage());
            document.save(output);
            source = output.toByteArray();
        }
        assertThrows(IllegalArgumentException.class, () -> new PdfOverlayEditStrategy().apply(source,
                List.of(new OverlayRequest(2, 1f, 1f, "bad", 12f))));
    }
}
