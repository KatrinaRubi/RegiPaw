package com.regipaw.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;

@Entity
@Table(name = "registrations")
public class Registration {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "registration_number", unique = true, nullable = false, length = 32)
  private String registrationNumber;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "pet_id", nullable = false)
  private Pet pet;

  @Column(name = "registration_type", nullable = false, length = 64)
  private String registrationType;

  @Column(name = "registration_date", nullable = false, length = 20)
  private String registrationDate;

  @Column(name = "applicable_fee", nullable = false, precision = 10, scale = 2)
  private BigDecimal applicableFee;

  @Column(name = "registration_status", nullable = false, length = 40)
  private String registrationStatus = "Active";

  @Column(name = "payment_status", nullable = false, length = 32)
  private String paymentStatus = "Pending";

  @Column(name = "created_at", nullable = false, length = 40)
  private String createdAt;

  public Registration() {}

  public Registration(
      String registrationNumber,
      Pet pet,
      String registrationType,
      String registrationDate,
      BigDecimal applicableFee,
      String registrationStatus,
      String paymentStatus,
      String createdAt) {
    this.registrationNumber = registrationNumber;
    this.pet = pet;
    this.registrationType = registrationType;
    this.registrationDate = registrationDate;
    this.applicableFee = applicableFee;
    this.registrationStatus = registrationStatus != null ? registrationStatus : "Active";
    this.paymentStatus = paymentStatus != null ? paymentStatus : "Pending";
    this.createdAt = createdAt;
  }

  public Long getId() {
    return id;
  }

  public void setId(Long id) {
    this.id = id;
  }

  public String getRegistrationNumber() {
    return registrationNumber;
  }

  public void setRegistrationNumber(String registrationNumber) {
    this.registrationNumber = registrationNumber;
  }

  public Pet getPet() {
    return pet;
  }

  public void setPet(Pet pet) {
    this.pet = pet;
  }

  public String getRegistrationType() {
    return registrationType;
  }

  public void setRegistrationType(String registrationType) {
    this.registrationType = registrationType;
  }

  public String getRegistrationDate() {
    return registrationDate;
  }

  public void setRegistrationDate(String registrationDate) {
    this.registrationDate = registrationDate;
  }

  public BigDecimal getApplicableFee() {
    return applicableFee;
  }

  public void setApplicableFee(BigDecimal applicableFee) {
    this.applicableFee = applicableFee;
  }

  public String getRegistrationStatus() {
    return registrationStatus;
  }

  public void setRegistrationStatus(String registrationStatus) {
    this.registrationStatus = registrationStatus;
  }

  public String getPaymentStatus() {
    return paymentStatus;
  }

  public void setPaymentStatus(String paymentStatus) {
    this.paymentStatus = paymentStatus;
  }

  public String getCreatedAt() {
    return createdAt;
  }

  public void setCreatedAt(String createdAt) {
    this.createdAt = createdAt;
  }
}
