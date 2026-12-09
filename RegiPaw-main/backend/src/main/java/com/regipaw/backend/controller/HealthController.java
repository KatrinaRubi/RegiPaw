package com.regipaw.backend.controller;

import java.sql.Connection;
import java.util.LinkedHashMap;
import java.util.Map;
import javax.sql.DataSource;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class HealthController {

  private final DataSource dataSource;

  public HealthController(DataSource dataSource) {
    this.dataSource = dataSource;
  }

  @GetMapping("/health")
  public ResponseEntity<Map<String, Object>> health() {
    Map<String, Object> body = new LinkedHashMap<>();
    try (Connection conn = dataSource.getConnection()) {
      body.put("ok", conn.isValid(2));
      body.put("backend", "spring-boot");
      body.put("database", conn.getCatalog());
      return ResponseEntity.ok(body);
    } catch (Exception ex) {
      body.put("ok", false);
      body.put("error", "Database connection unavailable: " + ex.getMessage());
      return ResponseEntity.status(503).body(body);
    }
  }
}
