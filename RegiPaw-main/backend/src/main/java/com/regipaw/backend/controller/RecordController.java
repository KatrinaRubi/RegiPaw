package com.regipaw.backend.controller;

import com.regipaw.backend.dto.RegistrationDtos.DeleteRecordResponse;
import com.regipaw.backend.dto.RegistrationDtos.RecordResponse;
import com.regipaw.backend.dto.RegistrationDtos.UpdateRecordRequest;
import com.regipaw.backend.exception.ApiException;
import com.regipaw.backend.service.RegistrationService;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/records")
public class RecordController {

  private final RegistrationService registrationService;

  public RecordController(RegistrationService registrationService) {
    this.registrationService = registrationService;
  }

  @GetMapping
  public ResponseEntity<List<RecordResponse>> searchRecords(
      @RequestParam(name = "q", defaultValue = "") String query,
      @RequestParam(name = "ownerId", defaultValue = "") String ownerId,
      @RequestParam(name = "status", defaultValue = "") String status) {
    return ResponseEntity.ok(registrationService.searchRecords(query, ownerId, status));
  }

  @GetMapping("/{petId}")
  public ResponseEntity<RecordResponse> getRecord(@PathVariable("petId") String petId) {
    RecordResponse record = registrationService.getRecordByPetId(petId);
    if (record == null) {
      throw new ApiException(HttpStatus.NOT_FOUND, "Pet record not found.");
    }
    return ResponseEntity.ok(record);
  }

  @PutMapping("/{petId}")
  public ResponseEntity<RecordResponse> updateRecord(
      @PathVariable("petId") String petId,
      @RequestBody(required = false) UpdateRecordRequest request) {
    return ResponseEntity.ok(registrationService.updateRecord(petId, request));
  }

  @DeleteMapping("/{petId}")
  public ResponseEntity<DeleteRecordResponse> deleteRecord(@PathVariable("petId") String petId) {
    return ResponseEntity.ok(registrationService.deleteRecord(petId));
  }
}
