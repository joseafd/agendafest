import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.*;
import java.nio.file.*;
import javax.imageio.*;
import javax.imageio.stream.ImageOutputStream;

// Optional build tool, run from source with the JDK on the Linux runner.
// Work only on the copied photographs, never the originals or editorial maps.
class ArtistPhotos {
    static long optimize(Path file) throws IOException {
        long size = Files.size(file);
        if (size < 90000) return 0;
        byte[] source = Files.readAllBytes(file);
        if (source[0] != -1 || source[1] != -40) return 0;
        // Leave copyright notices, orientation and colour profiles intact.
        for (int i = 2; i + 3 < source.length && source[i] == -1; ) {
            int marker = source[i+1] & 255;
            if (marker == 218) break;
            if (marker == 254 || (marker >= 225 && marker <= 239)) return 0;
            int length = (source[i+2] & 255)*256 + (source[i+3] & 255);
            if (length < 2) return 0;
            i += 2 + length;
        }
        BufferedImage image = ImageIO.read(new ByteArrayInputStream(source));
        if (image == null || image.getColorModel().getNumComponents() != 3) return 0;
        double scale = Math.min(1, 1024.0 / Math.max(image.getWidth(), image.getHeight()));
        int w = Math.max(1,(int)Math.round(image.getWidth()*scale));
        int h = Math.max(1,(int)Math.round(image.getHeight()*scale));
        BufferedImage resized = new BufferedImage(w,h,BufferedImage.TYPE_INT_RGB);
        Graphics2D g = resized.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.drawImage(image,0,0,w,h,null);
        } finally { g.dispose(); }
        ByteArrayOutputStream data = new ByteArrayOutputStream();
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        try (ImageOutputStream stream = ImageIO.createImageOutputStream(data)) {
            writer.setOutput(stream);
            ImageWriteParam options = writer.getDefaultWriteParam();
            options.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            options.setCompressionQuality(0.84f);
            if (options instanceof javax.imageio.plugins.jpeg.JPEGImageWriteParam jpeg) {
                jpeg.setOptimizeHuffmanTables(true);
            }
            writer.write(null,new IIOImage(resized,null,null),options);
        } finally { writer.dispose(); }
        if (data.size() >= size * .85) return 0;
        BufferedImage check = ImageIO.read(new ByteArrayInputStream(data.toByteArray()));
        if (check == null || check.getWidth()!=w || check.getHeight()!=h) return 0;
        Path temp = Files.createTempFile(file.getParent(),".photo-",".tmp");
        try {
            Files.write(temp,data.toByteArray());
            Files.move(temp,file,StandardCopyOption.REPLACE_EXISTING);
        } finally { Files.deleteIfExists(temp); }
        return size-data.size();
    }
    public static void main(String[] args) throws Exception {
        Path dir = Path.of("dist","images");
        int count = 0;
        long saved = 0;
        try (DirectoryStream<Path> files = Files.newDirectoryStream(dir,"*.jpg")) {
            for (Path file : files) {
                if (!Files.isRegularFile(file,LinkOption.NOFOLLOW_LINKS) ||
                    !file.getFileName().toString().matches("[A-Z0-9][A-Z0-9 -]*[.]jpg")) continue;
                long bytes = optimize(file);
                if (bytes>0) { count++; saved+=bytes; }
            }
        }
        System.out.println("AF_PHOTOS count=" + count + " saved=" + saved);
    }
}
