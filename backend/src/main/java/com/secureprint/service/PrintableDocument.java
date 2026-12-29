package com.secureprint.service;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.MemoryCacheImageInputStream;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;

final class PrintableDocument {
    private PrintableDocument() {}

    static boolean isPdf(byte[] bytes) {
        return bytes.length >= 5 && bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D'
                && bytes[3] == 'F' && bytes[4] == '-';
    }

    static PDDocument open(byte[] bytes) throws IOException {
        if (isPdf(bytes)) return Loader.loadPDF(bytes);
        if (bytes.length > 2 && bytes[0]=='P' && bytes[1]=='K') return Loader.loadPDF(OfficeConversion.convert(bytes));
        return imagePdf(bytes, null);
    }

    static PDDocument imagePdf(byte[] bytes, String expectedType) throws IOException {
        BufferedImage image;
        try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new IOException("Unknown image format");
            ImageReader reader = readers.next();
            try {
                String format = reader.getFormatName();
                String type = "png".equalsIgnoreCase(format) ? "image/png"
                        : "jpeg".equalsIgnoreCase(format) ? "image/jpeg" : "";
                if (type.isEmpty() || (expectedType != null && !type.equals(expectedType)))
                    throw new IOException("Image type mismatch");
                reader.setInput(input, true, true);
                long pixels = (long) reader.getWidth(0) * reader.getHeight(0);
                if (pixels <= 0 || pixels > 16000000L) throw new IOException("Image exceeds 16 megapixels");
                image = reader.read(0);
            } finally { reader.dispose(); }
        }
        PDDocument pdf = new PDDocument();
        try {
            PDPage page = new PDPage(PDRectangle.A4);
            pdf.addPage(page);
            float width = page.getMediaBox().getWidth(), height = page.getMediaBox().getHeight();
            float scale = Math.min(width / image.getWidth(), height / image.getHeight());
            float w = image.getWidth() * scale, h = image.getHeight() * scale;
            try (var stream = new PDPageContentStream(pdf, page)) {
                stream.drawImage(LosslessFactory.createFromImage(pdf, image), (width-w)/2, (height-h)/2, w, h);
            }
            return pdf;
        } catch (IOException | RuntimeException ex) { pdf.close(); throw ex; }
    }

    static byte[] preview(byte[] bytes) throws IOException {
        if (isPdf(bytes)) return bytes;
        return forPrint(bytes);
    }

    // The release path clears the decrypted buffer, so always return independent bytes.
    static byte[] forPrint(byte[] bytes) throws IOException {
        try (var pdf = open(bytes); var output = new ByteArrayOutputStream()) {
            pdf.save(output);
            return output.toByteArray();
        }
    }
}
