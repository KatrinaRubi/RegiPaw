package com.regipaw.backend.dto;

import java.math.BigDecimal;
import java.util.List;

public final class RegistrationDtos {

  private RegistrationDtos() {}

  public record OwnerInput(
      String fullName,
      String contactNumber,
      String emailAddress,
      String homeAddress,
      String address) {}

  public record PetInput(
      String petName,
      String species,
      String breed,
      String sex,
      String color,
      String birthDate,
      String photoData) {}

  public record RegistrationUpdateInput(
      String registrationType,
      String registrationDate,
      String registrationStatus,
      String paymentStatus) {}

  public record CreateRegistrationRequest(
      String ownerMode,
      String ownerId,
      OwnerInput owner,
      PetInput pet,
      String photoData,
      String registrationType,
      String registrationDate,
      String registrationStatus,
      String paymentStatus,
      BigDecimal applicableFee,
      Boolean simulateQrFailure) {}

  public record UpdateRecordRequest(
      PetInput pet, OwnerInput owner, RegistrationUpdateInput registration) {}

  public record OwnerPetSummary(
      String petId,
      String petName,
      String species,
      String breed,
      String sex,
      String color,
      String birthDate,
      String registrationNumber,
      String registrationType,
      String registrationDate,
      BigDecimal applicableFee,
      String registrationStatus,
      String paymentStatus,
      String qrStatus,
      String codeValue) {}

  public record OwnerSummaryResponse(
      String id,
      String fullName,
      String contactNumber,
      String emailAddress,
      String homeAddress,
      String address,
      String createdAt,
      int petCount,
      List<OwnerPetSummary> pets) {}

  public record RecordResponse(
      String petId,
      String petName,
      String species,
      String breed,
      String sex,
      String color,
      String birthDate,
      String photoData,
      String createdAt,
      String ownerId,
      String ownerName,
      String contactNumber,
      String emailAddress,
      String homeAddress,
      Long registrationRowId,
      String registrationNumber,
      String registrationId,
      String registrationType,
      String registrationDate,
      BigDecimal applicableFee,
      String registrationStatus,
      String paymentStatus,
      Long qrCodeId,
      String codeValue,
      String qrStatus,
      String qrDataUrl,
      String qrGeneratedAt,
      int ownerPetCount,
      List<OwnerPetSummary> ownerPets) {}

  public record OwnerDetailResponse(
      String id,
      String fullName,
      String contactNumber,
      String emailAddress,
      String homeAddress,
      String createdAt,
      int petCount,
      List<RecordResponse> records) {}

  public record DeleteRecordResponse(
      boolean deleted,
      String petId,
      String petName,
      String ownerId,
      String ownerName,
      String registrationNumber,
      boolean ownerDeleted) {}
}
