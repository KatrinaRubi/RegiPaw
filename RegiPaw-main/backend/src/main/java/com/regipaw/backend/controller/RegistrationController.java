package com.regipaw.backend.controller;

import com.regipaw.backend.dto.RegistrationDtos.CreateRegistrationRequest;
import com.regipaw.backend.dto.RegistrationDtos.RecordResponse;
import com.regipaw.backend.service.RegistrationService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/registrations")
public class RegistrationController {

  private final RegistrationService registrationService;

  public RegistrationController(RegistrationService registrationService) {
    this.registrationService = registrationService;
  }

  @PostMapping
  public ResponseEntity<RecordResponse> createRegistration(
      @RequestBody(required = false) CreateRegistrationRequest request) {
    RecordResponse created = registrationService.createRegistration(request);
    return ResponseEntity.status(HttpStatus.CREATED).body(created);
  }
}
