package com.regipaw.backend.service;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.client.j2se.MatrixToImageConfig;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import java.io.ByteArrayOutputStream;
import java.util.Base64;
import java.util.EnumMap;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class QrCodeService {

  private static final int QR_SIZE = 320;
  private static final int DARK_NAVY_ARGB = 0xFF0D2235;
  private static final int WHITE_ARGB = 0xFFFFFFFF;

  public String generateQrDataUrl(String codeValue) throws Exception {
    Map<EncodeHintType, Object> hints = new EnumMap<>(EncodeHintType.class);
    hints.put(EncodeHintType.MARGIN, 2);
    hints.put(EncodeHintType.CHARACTER_SET, "UTF-8");

    QRCodeWriter writer = new QRCodeWriter();
    BitMatrix bitMatrix = writer.encode(codeValue, BarcodeFormat.QR_CODE, QR_SIZE, QR_SIZE, hints);

    ByteArrayOutputStream out = new ByteArrayOutputStream();
    MatrixToImageConfig colors = new MatrixToImageConfig(DARK_NAVY_ARGB, WHITE_ARGB);
    MatrixToImageWriter.writeToStream(bitMatrix, "PNG", out, colors);

    String base64 = Base64.getEncoder().encodeToString(out.toByteArray());
    return "data:image/png;base64," + base64;
  }
}
