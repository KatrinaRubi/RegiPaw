package com.regipaw.backend.controller;

import com.regipaw.backend.service.FeeService;
import java.math.BigDecimal;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/fees")
public class FeeController {

  private final FeeService feeService;

  public FeeController(FeeService feeService) {
    this.feeService = feeService;
  }

  @GetMapping
  public ResponseEntity<Map<String, BigDecimal>> getFees() {
    return ResponseEntity.ok(feeService.getActiveFeeSchedule());
  }
}
