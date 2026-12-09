package com.regipaw.backend.service;

import com.regipaw.backend.exception.ApiException;
import java.math.BigDecimal;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class FeeService {

  public static final String ANNUAL_REGISTRATION = "Annual Registration";
  public static final String PERPETUAL_REGISTRATION = "Perpetual Registration";

  private final Map<String, BigDecimal> activeFeeSchedule;
  private final Map<String, BigDecimal> legacyFeeSchedule;

  public FeeService() {
    Map<String, BigDecimal> active = new LinkedHashMap<>();
    active.put(ANNUAL_REGISTRATION, new BigDecimal("200.00"));
    active.put(PERPETUAL_REGISTRATION, new BigDecimal("600.00"));
    this.activeFeeSchedule = Collections.unmodifiableMap(active);

    Map<String, BigDecimal> legacy = new LinkedHashMap<>();
    legacy.put("New registration", new BigDecimal("150.00"));
    legacy.put("Renewal", new BigDecimal("100.00"));
    this.legacyFeeSchedule = Collections.unmodifiableMap(legacy);
  }

  public Map<String, BigDecimal> getActiveFeeSchedule() {
    return activeFeeSchedule;
  }

  /**
   * Calculates and enforces the fee strictly on the backend for new registrations.
   * Client-supplied fees are never trusted.
   */
  public BigDecimal calculateFeeForNewRegistration(String registrationType) {
    if (registrationType == null || registrationType.isBlank()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Registration Type must be selected.");
    }
    String trimmed = registrationType.trim();
    BigDecimal fee = activeFeeSchedule.get(trimmed);
    if (fee == null) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST,
          "Select a valid registration type (Annual Registration or Perpetual Registration).");
    }
    return fee;
  }

  /**
   * Preserves historical registration types and fees on older records when unrelated fields are
   * updated, while recalculating if switched to an active registration type.
   */
  public BigDecimal resolveFeeForUpdate(
      String requestedType, String currentType, BigDecimal currentFee) {
    if (requestedType == null || requestedType.isBlank()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Registration Type must be selected.");
    }
    String trimmed = requestedType.trim();
    if (activeFeeSchedule.containsKey(trimmed)) {
      return activeFeeSchedule.get(trimmed);
    }
    if (trimmed.equals(currentType) && legacyFeeSchedule.containsKey(trimmed)) {
      return currentFee != null ? currentFee : legacyFeeSchedule.get(trimmed);
    }
    throw new ApiException(
        HttpStatus.BAD_REQUEST,
        "Select a valid registration type (Annual Registration or Perpetual Registration).");
  }
}
