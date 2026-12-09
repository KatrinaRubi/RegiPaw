package com.regipaw.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "qr_codes")
public class QrCode {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @OneToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "pet_id", nullable = false, unique = true)
  private Pet pet;

  @Column(name = "code_value", nullable = false, unique = true, length = 64)
  private String codeValue;

  @Column(name = "qr_status", nullable = false, length = 24)
  private String qrStatus = "Active";

  @Column(name = "qr_data_url", nullable = false, columnDefinition = "LONGTEXT")
  private String qrDataUrl = "";

  @Column(name = "generated_at", nullable = false, length = 40)
  private String generatedAt;

  public QrCode() {}

  public QrCode(Pet pet, String codeValue, String qrStatus, String qrDataUrl, String generatedAt) {
    this.pet = pet;
    this.codeValue = codeValue;
    this.qrStatus = qrStatus != null ? qrStatus : "Active";
    this.qrDataUrl = qrDataUrl != null ? qrDataUrl : "";
    this.generatedAt = generatedAt;
  }

  public Long getId() {
    return id;
  }

  public void setId(Long id) {
    this.id = id;
  }

  public Pet getPet() {
    return pet;
  }

  public void setPet(Pet pet) {
    this.pet = pet;
  }

  public String getCodeValue() {
    return codeValue;
  }

  public void setCodeValue(String codeValue) {
    this.codeValue = codeValue;
  }

  public String getQrStatus() {
    return qrStatus;
  }

  public void setQrStatus(String qrStatus) {
    this.qrStatus = qrStatus;
  }

  public String getQrDataUrl() {
    return qrDataUrl;
  }

  public void setQrDataUrl(String qrDataUrl) {
    this.qrDataUrl = qrDataUrl != null ? qrDataUrl : "";
  }

  public String getGeneratedAt() {
    return generatedAt;
  }

  public void setGeneratedAt(String generatedAt) {
    this.generatedAt = generatedAt;
  }
}
