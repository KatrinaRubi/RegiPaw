package com.regipaw.backend.controller;

import com.regipaw.backend.dto.RegistrationDtos.OwnerDetailResponse;
import com.regipaw.backend.dto.RegistrationDtos.OwnerSummaryResponse;
import com.regipaw.backend.service.RegistrationService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/owners")
public class OwnerController {

  private final RegistrationService registrationService;

  public OwnerController(RegistrationService registrationService) {
    this.registrationService = registrationService;
  }

  @GetMapping
  public ResponseEntity<List<OwnerSummaryResponse>> listOwners(
      @RequestParam(name = "q", defaultValue = "") String query) {
    return ResponseEntity.ok(registrationService.listOwners(query));
  }

  @GetMapping("/{id}")
  public ResponseEntity<OwnerDetailResponse> getOwner(@PathVariable("id") String ownerId) {
    return ResponseEntity.ok(registrationService.getOwnerDetail(ownerId));
  }
}
