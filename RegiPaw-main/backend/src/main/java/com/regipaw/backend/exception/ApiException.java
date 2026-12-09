package com.regipaw.backend.exception;

import org.springframework.http.HttpStatus;

public class ApiException extends RuntimeException {

  private final HttpStatus status;
  private final String code;
  private final String petId;
  private final String ownerId;

  public ApiException(HttpStatus status, String message) {
    this(status, message, null, null, null);
  }

  public ApiException(HttpStatus status, String message, String code, String petId, String ownerId) {
    super(message);
    this.status = status;
    this.code = code;
    this.petId = petId;
    this.ownerId = ownerId;
  }

  public HttpStatus getStatus() {
    return status;
  }

  public String getCode() {
    return code;
  }

  public String getPetId() {
    return petId;
  }

  public String getOwnerId() {
    return ownerId;
  }
}
