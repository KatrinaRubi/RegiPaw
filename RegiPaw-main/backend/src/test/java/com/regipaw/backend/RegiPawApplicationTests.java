package com.regipaw.backend;

import static org.assertj.core.api.Assertions.assertThat;

import com.regipaw.backend.dto.RegistrationDtos.RecordResponse;
import com.regipaw.backend.service.FeeService;
import com.regipaw.backend.service.RegistrationService;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class RegiPawApplicationTests {

  @Autowired private TestRestTemplate restTemplate;
  @Autowired private FeeService feeService;
  @Autowired private RegistrationService registrationService;

  @Test
  void contextLoadsAndConnectsToMysql() {
    ResponseEntity<Map> res = restTemplate.getForEntity("/api/health", Map.class);
    assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
    assertThat(res.getBody()).isNotNull();
    assertThat(res.getBody().get("ok")).isEqualTo(true);
    assertThat(res.getBody().get("backend")).isEqualTo("spring-boot");
    assertThat(res.getBody().get("database")).isEqualTo("regipaw_db");
  }

  @Test
  void feeScheduleAndHistoricalRecordsArePreserved() {
    assertThat(feeService.calculateFeeForNewRegistration("Annual Registration"))
        .isEqualByComparingTo(new BigDecimal("200.00"));
    assertThat(feeService.calculateFeeForNewRegistration("Perpetual Registration"))
        .isEqualByComparingTo(new BigDecimal("600.00"));

    List<RecordResponse> records = registrationService.searchRecords("", "", "");
    assertThat(records).hasSizeGreaterThanOrEqualTo(4);
    assertThat(records)
        .anySatisfy(
            r -> {
              assertThat(r.petName()).isEqualTo("Kochi");
              assertThat(r.registrationType()).isEqualTo("Annual Registration");
              assertThat(r.applicableFee()).isEqualByComparingTo(new BigDecimal("200.00"));
              assertThat(r.qrDataUrl()).startsWith("data:image/png;base64,");
            });
    assertThat(records)
        .anySatisfy(
            r -> {
              assertThat(r.petName()).isEqualTo("Luna");
              assertThat(r.registrationType()).isEqualTo("Perpetual Registration");
              assertThat(r.applicableFee()).isEqualByComparingTo(new BigDecimal("600.00"));
            });
  }
}
