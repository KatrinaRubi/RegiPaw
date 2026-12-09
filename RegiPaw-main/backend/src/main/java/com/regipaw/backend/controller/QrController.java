package com.regipaw.backend.controller;

import com.regipaw.backend.dto.RegistrationDtos.RecordResponse;
import com.regipaw.backend.service.RegistrationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class QrController {

  private final RegistrationService registrationService;

  public QrController(RegistrationService registrationService) {
    this.registrationService = registrationService;
  }

  @PostMapping("/pets/{petId}/qr/retry")
  public ResponseEntity<RecordResponse> retryQrGeneration(@PathVariable("petId") String petId) {
    return ResponseEntity.ok(registrationService.retryQrGeneration(petId));
  }

  @GetMapping("/qr/lookup")
  public ResponseEntity<RecordResponse> lookupQrCode(
      @RequestParam(name = "code", defaultValue = "") String code) {
    return ResponseEntity.ok(registrationService.lookupQrCode(code));
  }
}
