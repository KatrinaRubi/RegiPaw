package com.regipaw.backend;

import static org.assertj.core.api.Assertions.assertThat;

import com.regipaw.backend.dto.RegistrationDtos.CreateRegistrationRequest;
import com.regipaw.backend.dto.RegistrationDtos.DeleteRecordResponse;
import com.regipaw.backend.dto.RegistrationDtos.OwnerDetailResponse;
import com.regipaw.backend.dto.RegistrationDtos.OwnerInput;
import com.regipaw.backend.dto.RegistrationDtos.OwnerSummaryResponse;
import com.regipaw.backend.dto.RegistrationDtos.PetInput;
import com.regipaw.backend.dto.RegistrationDtos.RecordResponse;
import com.regipaw.backend.dto.RegistrationDtos.RegistrationUpdateInput;
import com.regipaw.backend.dto.RegistrationDtos.UpdateRecordRequest;
import java.math.BigDecimal;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class RegiPawApiIntegrationTests {

  private static final String TINY_PNG_DATA_URL =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

  @Autowired private TestRestTemplate restTemplate;

  @Test
  void fullRestApiAndFeeAndQrAndTeammateEndpointsWorkEndToEnd() {
    // 1. GET /api/fees
    ResponseEntity<Map> feesRes = restTemplate.getForEntity("/api/fees", Map.class);
    assertThat(feesRes.getStatusCode()).isEqualTo(HttpStatus.OK);
    assertThat(feesRes.getBody()).isNotNull();
    assertThat(new BigDecimal(feesRes.getBody().get("Annual Registration").toString()))
        .isEqualByComparingTo("200.00");
    assertThat(new BigDecimal(feesRes.getBody().get("Perpetual Registration").toString()))
        .isEqualByComparingTo("600.00");

    // 2. Validation errors: missing fields & invalid phone -> 400
    CreateRegistrationRequest invalidPhoneReq =
        new CreateRegistrationRequest(
            "new",
            null,
            new OwnerInput("Test User", "abc-bad", "", "Cebu City", null),
            new PetInput("Rex", "Dog", "Aspin", "Male", "Black", "2024-01-01", null),
            "",
            "Annual Registration",
            "2026-11-30",
            "Active",
            "Pending",
            null,
            false);
    ResponseEntity<Map> badPhoneRes =
        restTemplate.postForEntity("/api/registrations", invalidPhoneReq, Map.class);
    assertThat(badPhoneRes.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    assertThat(badPhoneRes.getBody()).containsKey("error");

    // 3. POST /api/registrations (New Owner + Annual Registration + tampered client fee ₱1 -> must save ₱200.00 + photo)
    String uniquePhone = "0917 909 " + (1000 + (int) (Math.random() * 8999));
    CreateRegistrationRequest annualReq =
        new CreateRegistrationRequest(
            "new",
            null,
            new OwnerInput(
                "Integration Owner",
                uniquePhone,
                "owner@test.local",
                "IT Park, Cebu City",
                null),
            new PetInput("Bolt", "Dog", "Aspin", "Male", "White", "2 years", null),
            TINY_PNG_DATA_URL,
            "Annual Registration",
            "2026-11-30",
            "Active",
            "Pending",
            new BigDecimal("1.00"),
            false);

    ResponseEntity<RecordResponse> created1Res =
        restTemplate.postForEntity("/api/registrations", annualReq, RecordResponse.class);
    assertThat(created1Res.getStatusCode()).isEqualTo(HttpStatus.CREATED);
    RecordResponse bolt = created1Res.getBody();
    assertThat(bolt).isNotNull();
    assertThat(bolt.applicableFee()).isEqualByComparingTo("200.00");
    assertThat(bolt.photoData()).isEqualTo(TINY_PNG_DATA_URL);
    assertThat(bolt.qrStatus()).isEqualTo("Active");
    assertThat(bolt.qrDataUrl()).startsWith("data:image/png;base64,");
    assertThat(bolt.registrationNumber()).matches("^RP-2026-\\d{6}$");

    String createdOwnerId = bolt.ownerId();
    String boltPetId = bolt.petId();
    String pennyPetId = null;

    try {
      // 4. Duplicate new-owner guard -> 409 CONFLICT
      ResponseEntity<Map> dupOwnerRes =
          restTemplate.postForEntity("/api/registrations", annualReq, Map.class);
      assertThat(dupOwnerRes.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
      assertThat(dupOwnerRes.getBody().get("code")).isEqualTo("DUPLICATE_OWNER");

      // 5. Existing Owner + Perpetual Registration (₱600.00) + simulated QR failure -> retry QR
      CreateRegistrationRequest perpetualReq =
          new CreateRegistrationRequest(
              "existing",
              createdOwnerId,
              null,
              new PetInput("Penny", "Cat", "Puspin", "Female", "Orange", "2024-06-01", null),
              "",
              "Perpetual Registration",
              "2026-11-30",
              "Active",
              "Paid",
              null,
              true);

      ResponseEntity<RecordResponse> created2Res =
          restTemplate.postForEntity("/api/registrations", perpetualReq, RecordResponse.class);
      assertThat(created2Res.getStatusCode()).isEqualTo(HttpStatus.CREATED);
      RecordResponse penny = created2Res.getBody();
      assertThat(penny).isNotNull();
      pennyPetId = penny.petId();
      assertThat(penny.applicableFee()).isEqualByComparingTo("600.00");
      assertThat(penny.ownerPetCount()).isEqualTo(2);
      assertThat(penny.qrStatus()).isEqualTo("Failed");

      // Retry QR endpoint -> Active
      ResponseEntity<RecordResponse> retryRes =
          restTemplate.postForEntity(
              "/api/pets/" + pennyPetId + "/qr/retry", null, RecordResponse.class);
      assertThat(retryRes.getStatusCode()).isEqualTo(HttpStatus.OK);
      assertThat(retryRes.getBody().qrStatus()).isEqualTo("Active");

      // 6. GET /api/owners & GET /api/owners/{id}
      ResponseEntity<OwnerSummaryResponse[]> ownersRes =
          restTemplate.getForEntity(
              "/api/owners?q={q}", OwnerSummaryResponse[].class, "Integration Owner");
      assertThat(ownersRes.getStatusCode()).isEqualTo(HttpStatus.OK);
      assertThat(ownersRes.getBody()).hasSize(1);
      assertThat(ownersRes.getBody()[0].petCount()).isEqualTo(2);

      ResponseEntity<OwnerDetailResponse> ownerDetailRes =
          restTemplate.getForEntity("/api/owners/" + createdOwnerId, OwnerDetailResponse.class);
      assertThat(ownerDetailRes.getStatusCode()).isEqualTo(HttpStatus.OK);
      assertThat(ownerDetailRes.getBody().records()).hasSize(2);

      // 7. GET /api/records/{petId} & PUT /api/records/{petId}
      UpdateRecordRequest updateReq =
          new UpdateRecordRequest(
              new PetInput("Bolt Updated", "Dog", "Aspin", "Male", "White", "2 years", null),
              new OwnerInput(
                  "Integration Owner",
                  uniquePhone,
                  "owner@test.local",
                  "IT Park, Cebu City",
                  null),
              new RegistrationUpdateInput(
                  "Perpetual Registration", "2026-11-30", "Pending verification", "Paid"));

      ResponseEntity<RecordResponse> updatedRes =
          restTemplate.exchange(
              "/api/records/" + boltPetId,
              HttpMethod.PUT,
              new HttpEntity<>(updateReq),
              RecordResponse.class);
      assertThat(updatedRes.getStatusCode()).isEqualTo(HttpStatus.OK);
      assertThat(updatedRes.getBody().petName()).isEqualTo("Bolt Updated");
      assertThat(updatedRes.getBody().applicableFee()).isEqualByComparingTo("600.00");
      assertThat(updatedRes.getBody().registrationStatus()).isEqualTo("Pending verification");

      // 8. GET /api/qr/lookup (valid + invalid)
      ResponseEntity<RecordResponse> qrLookupRes =
          restTemplate.getForEntity(
              "/api/qr/lookup?code=" + bolt.codeValue(), RecordResponse.class);
      assertThat(qrLookupRes.getStatusCode()).isEqualTo(HttpStatus.OK);
      assertThat(qrLookupRes.getBody().petId()).isEqualTo(boltPetId);

      ResponseEntity<Map> qrMissingRes =
          restTemplate.getForEntity("/api/qr/lookup?code=REGIPAW:RP-2026-999999", Map.class);
      assertThat(qrMissingRes.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    } finally {
      // 9. Clean up test records via DELETE /api/records/{petId} and verify multi-pet -> orphan cleanup
      if (pennyPetId != null) {
        ResponseEntity<DeleteRecordResponse> del1 =
            restTemplate.exchange(
                "/api/records/" + pennyPetId,
                HttpMethod.DELETE,
                null,
                DeleteRecordResponse.class);
        assertThat(del1.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(del1.getBody().ownerDeleted()).isFalse();
      }
      ResponseEntity<DeleteRecordResponse> del2 =
          restTemplate.exchange(
              "/api/records/" + boltPetId, HttpMethod.DELETE, null, DeleteRecordResponse.class);
      assertThat(del2.getStatusCode()).isEqualTo(HttpStatus.OK);
      assertThat(del2.getBody().ownerDeleted()).isTrue();
    }
  }
}
