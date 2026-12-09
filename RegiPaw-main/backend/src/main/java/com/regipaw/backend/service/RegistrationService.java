package com.regipaw.backend.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.regipaw.backend.dto.RegistrationDtos.CreateRegistrationRequest;
import com.regipaw.backend.dto.RegistrationDtos.DeleteRecordResponse;
import com.regipaw.backend.dto.RegistrationDtos.OwnerDetailResponse;
import com.regipaw.backend.dto.RegistrationDtos.OwnerInput;
import com.regipaw.backend.dto.RegistrationDtos.OwnerPetSummary;
import com.regipaw.backend.dto.RegistrationDtos.OwnerSummaryResponse;
import com.regipaw.backend.dto.RegistrationDtos.PetInput;
import com.regipaw.backend.dto.RegistrationDtos.RecordResponse;
import com.regipaw.backend.dto.RegistrationDtos.RegistrationUpdateInput;
import com.regipaw.backend.dto.RegistrationDtos.UpdateRecordRequest;
import com.regipaw.backend.exception.ApiException;
import com.regipaw.backend.model.Owner;
import com.regipaw.backend.model.Pet;
import com.regipaw.backend.model.QrCode;
import com.regipaw.backend.model.Registration;
import com.regipaw.backend.repository.OwnerRepository;
import com.regipaw.backend.repository.PetRepository;
import com.regipaw.backend.repository.QrCodeRepository;
import com.regipaw.backend.repository.RegistrationRepository;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class RegistrationService {

  private static final Set<String> VALID_SPECIES = Set.of("Dog", "Cat", "Other");
  private static final Set<String> VALID_SEX = Set.of("", "Male", "Female");
  private static final Set<String> VALID_REG_STATUS = Set.of("Active", "Pending verification");
  private static final Set<String> VALID_PAY_STATUS = Set.of("Pending", "Unpaid", "Paid");

  private static final Pattern PHONE_CHARS = Pattern.compile("^[0-9+\\-().\\s]+$");
  private static final Pattern ISO_DATE = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}$");
  private static final Pattern BASE64_IMAGE =
      Pattern.compile("^data:image/[a-zA-Z0-9.+-]+;base64,.+", Pattern.DOTALL);
  private static final Pattern RP_NUMBER =
      Pattern.compile("RP-\\d{4}-\\d{4,8}", Pattern.CASE_INSENSITIVE);

  private final OwnerRepository ownerRepository;
  private final PetRepository petRepository;
  private final RegistrationRepository registrationRepository;
  private final QrCodeRepository qrCodeRepository;
  private final FeeService feeService;
  private final QrCodeService qrCodeService;
  private final TransactionTemplate transactionTemplate;
  private final ObjectMapper objectMapper;

  public RegistrationService(
      OwnerRepository ownerRepository,
      PetRepository petRepository,
      RegistrationRepository registrationRepository,
      QrCodeRepository qrCodeRepository,
      FeeService feeService,
      QrCodeService qrCodeService,
      TransactionTemplate transactionTemplate,
      ObjectMapper objectMapper) {
    this.ownerRepository = ownerRepository;
    this.petRepository = petRepository;
    this.registrationRepository = registrationRepository;
    this.qrCodeRepository = qrCodeRepository;
    this.feeService = feeService;
    this.qrCodeService = qrCodeService;
    this.transactionTemplate = transactionTemplate;
    this.objectMapper = objectMapper;
  }

  private static String required(String value, String label) {
    if (value == null || value.trim().isEmpty()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, label + " is required.");
    }
    return value.trim();
  }

  private static String safeTrim(String value) {
    return value == null ? "" : value.trim();
  }

  private static String digitsOnly(String value) {
    return value == null ? "" : value.replaceAll("\\D", "");
  }

  private static String validateContactNumber(String raw) {
    String value = required(raw, "Contact number");
    String digits = digitsOnly(value);
    if (!PHONE_CHARS.matcher(value).matches() || digits.length() < 7) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST,
          "Enter a valid contact number (at least 7 digits; numbers, spaces, +, -, or parentheses).");
    }
    return value;
  }

  private static void validatePhotoData(String photoData) {
    if (photoData != null && !photoData.isEmpty()) {
      if (photoData.length() > 8_000_000) {
        throw new ApiException(
            HttpStatus.PAYLOAD_TOO_LARGE, "Pet photo is too large (max ~5 MB image).");
      }
      if (!BASE64_IMAGE.matcher(photoData).matches()) {
        throw new ApiException(HttpStatus.BAD_REQUEST, "Pet photo must be a valid image file.");
      }
    }
  }

  private static String formatRegNumber(String year, long seq) {
    return String.format("RP-%s-%06d", year, seq);
  }

  private synchronized String nextRegistrationNumber(String registrationDate) {
    String year =
        (registrationDate != null && registrationDate.length() >= 4)
            ? registrationDate.substring(0, 4)
            : String.valueOf(LocalDate.now().getYear());
    long seq = registrationRepository.findTopByOrderByIdDesc().map(r -> r.getId() + 1L).orElse(1L);
    String candidate = formatRegNumber(year, seq);
    while (registrationRepository.existsByRegistrationNumber(candidate)) {
      seq++;
      candidate = formatRegNumber(year, seq);
    }
    return candidate;
  }

  private OwnerPetSummary toOwnerPetSummary(Registration reg) {
    Pet pet = reg.getPet();
    QrCode qr = pet.getQrCode();
    return new OwnerPetSummary(
        pet.getId(),
        pet.getPetName(),
        pet.getSpecies(),
        pet.getBreed(),
        pet.getSex(),
        pet.getColor(),
        pet.getBirthDate(),
        reg.getRegistrationNumber(),
        reg.getRegistrationType(),
        reg.getRegistrationDate(),
        reg.getApplicableFee(),
        reg.getRegistrationStatus(),
        reg.getPaymentStatus(),
        qr != null ? qr.getQrStatus() : "Pending",
        qr != null ? qr.getCodeValue() : "");
  }

  private Map<String, List<OwnerPetSummary>> buildOwnerPetsMap(List<Registration> allRegs) {
    Map<String, List<OwnerPetSummary>> byOwner = new LinkedHashMap<>();
    for (Registration reg : allRegs) {
      String ownerId = reg.getPet().getOwner().getId();
      byOwner.computeIfAbsent(ownerId, k -> new ArrayList<>()).add(toOwnerPetSummary(reg));
    }
    return byOwner;
  }

  private RecordResponse toRecordResponse(
      Registration reg, List<OwnerPetSummary> ownerPetsForThisOwner) {
    Pet pet = reg.getPet();
    Owner owner = pet.getOwner();
    QrCode qr = pet.getQrCode();
    List<OwnerPetSummary> pets =
        ownerPetsForThisOwner != null ? ownerPetsForThisOwner : List.of(toOwnerPetSummary(reg));

    return new RecordResponse(
        pet.getId(),
        pet.getPetName(),
        pet.getSpecies(),
        pet.getBreed(),
        pet.getSex(),
        pet.getColor(),
        pet.getBirthDate(),
        pet.getPhotoData(),
        pet.getCreatedAt(),
        owner.getId(),
        owner.getFullName(),
        owner.getContactNumber(),
        owner.getEmailAddress(),
        owner.getAddress(),
        reg.getId(),
        reg.getRegistrationNumber(),
        reg.getRegistrationNumber(),
        reg.getRegistrationType(),
        reg.getRegistrationDate(),
        reg.getApplicableFee(),
        reg.getRegistrationStatus(),
        reg.getPaymentStatus(),
        qr != null ? qr.getId() : null,
        qr != null ? qr.getCodeValue() : "",
        qr != null ? qr.getQrStatus() : "Pending",
        qr != null ? qr.getQrDataUrl() : "",
        qr != null ? qr.getGeneratedAt() : "",
        pets.size(),
        pets);
  }

  public RecordResponse getRecordByPetId(String petId) {
    List<Registration> petRegs = registrationRepository.findByPetIdWithDetails(petId);
    if (petRegs.isEmpty()) {
      return null;
    }
    Registration latest = petRegs.get(0);
    String ownerId = latest.getPet().getOwner().getId();
    List<OwnerPetSummary> ownerPets =
        registrationRepository.findByOwnerIdWithDetails(ownerId).stream()
            .map(this::toOwnerPetSummary)
            .toList();
    return toRecordResponse(latest, ownerPets);
  }

  public List<OwnerSummaryResponse> listOwners(String searchQuery) {
    String q = safeTrim(searchQuery).toLowerCase(Locale.ROOT);
    List<Owner> owners = ownerRepository.findAllByOrderByFullNameAsc();
    Map<String, List<OwnerPetSummary>> petsByOwner =
        buildOwnerPetsMap(registrationRepository.findAllWithDetails());

    List<OwnerSummaryResponse> responses =
        owners.stream()
            .map(
                owner -> {
                  List<OwnerPetSummary> pets =
                      petsByOwner.getOrDefault(owner.getId(), List.of());
                  return new OwnerSummaryResponse(
                      owner.getId(),
                      owner.getFullName(),
                      owner.getContactNumber(),
                      owner.getEmailAddress(),
                      owner.getAddress(),
                      owner.getAddress(),
                      owner.getCreatedAt(),
                      pets.size(),
                      pets);
                })
            .toList();

    if (q.isEmpty()) {
      return responses;
    }

    return responses.stream()
        .filter(
            o -> {
              if (o.fullName().toLowerCase(Locale.ROOT).contains(q)
                  || o.contactNumber().toLowerCase(Locale.ROOT).contains(q)
                  || o.emailAddress().toLowerCase(Locale.ROOT).contains(q)
                  || o.homeAddress().toLowerCase(Locale.ROOT).contains(q)) {
                return true;
              }
              return o.pets().stream()
                  .anyMatch(
                      p ->
                          p.petName().toLowerCase(Locale.ROOT).contains(q)
                              || p.registrationNumber().toLowerCase(Locale.ROOT).contains(q));
            })
        .toList();
  }

  public OwnerDetailResponse getOwnerDetail(String ownerId) {
    Owner owner =
        ownerRepository
            .findById(ownerId)
            .orElseThrow(
                () -> new ApiException(HttpStatus.NOT_FOUND, "Owner record not found."));

    List<Registration> ownerRegs = registrationRepository.findByOwnerIdWithDetails(ownerId);
    List<OwnerPetSummary> petSummaries =
        ownerRegs.stream().map(this::toOwnerPetSummary).toList();
    List<RecordResponse> records =
        ownerRegs.stream().map(r -> toRecordResponse(r, petSummaries)).toList();

    return new OwnerDetailResponse(
        owner.getId(),
        owner.getFullName(),
        owner.getContactNumber(),
        owner.getEmailAddress(),
        owner.getAddress(),
        owner.getCreatedAt(),
        records.size(),
        records);
  }

  public List<RecordResponse> searchRecords(String query, String ownerId, String status) {
    String q = safeTrim(query).toLowerCase(Locale.ROOT);
    String ownerFilter = safeTrim(ownerId);
    String statusFilter = safeTrim(status);

    List<Registration> allRegs = registrationRepository.findAllWithDetails();
    Map<String, List<OwnerPetSummary>> petsByOwner = buildOwnerPetsMap(allRegs);

    return allRegs.stream()
        .filter(
            r -> {
              Pet p = r.getPet();
              Owner o = p.getOwner();
              if (!ownerFilter.isEmpty() && !o.getId().equals(ownerFilter)) {
                return false;
              }
              if (!statusFilter.isEmpty()
                  && !r.getRegistrationStatus().equalsIgnoreCase(statusFilter)
                  && !r.getPaymentStatus().equalsIgnoreCase(statusFilter)) {
                return false;
              }
              if (!q.isEmpty()) {
                return p.getPetName().toLowerCase(Locale.ROOT).contains(q)
                    || o.getFullName().toLowerCase(Locale.ROOT).contains(q)
                    || o.getContactNumber().toLowerCase(Locale.ROOT).contains(q)
                    || r.getRegistrationNumber().toLowerCase(Locale.ROOT).contains(q)
                    || p.getBreed().toLowerCase(Locale.ROOT).contains(q);
              }
              return true;
            })
        .map(r -> toRecordResponse(r, petsByOwner.get(r.getPet().getOwner().getId())))
        .toList();
  }

  public RecordResponse createRegistration(CreateRegistrationRequest body) {
    if (body == null) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Registration request body is required.");
    }

    String nowIso = Instant.now().toString();
    boolean existingMode = "existing".equalsIgnoreCase(safeTrim(body.ownerMode()));

    OwnerInput ownerIn = body.owner();
    PetInput petIn = body.pet();

    final String resolvedOwnerId;
    final String newOwnerFullName;
    final String newOwnerContact;
    final String newOwnerEmail;
    final String newOwnerAddress;

    if (existingMode) {
      resolvedOwnerId = required(body.ownerId(), "Existing owner selection");
      if (!ownerRepository.existsById(resolvedOwnerId)) {
        throw new ApiException(
            HttpStatus.NOT_FOUND, "Selected existing owner was not found.");
      }
      newOwnerFullName = null;
      newOwnerContact = null;
      newOwnerEmail = null;
      newOwnerAddress = null;
    } else {
      if (ownerIn == null) {
        throw new ApiException(HttpStatus.BAD_REQUEST, "Owner full name is required.");
      }
      newOwnerFullName = required(ownerIn.fullName(), "Owner full name");
      newOwnerContact = validateContactNumber(ownerIn.contactNumber());
      newOwnerEmail = safeTrim(ownerIn.emailAddress());
      String rawAddr =
          ownerIn.homeAddress() != null ? ownerIn.homeAddress() : ownerIn.address();
      newOwnerAddress = safeTrim(rawAddr);

      // Guard against unintentional duplicate owner creation (Checklist §8)
      String targetDigits = digitsOnly(newOwnerContact);
      Owner duplicateOwner =
          ownerRepository.findAll().stream()
              .filter(
                  existing ->
                      existing.getFullName().equalsIgnoreCase(newOwnerFullName)
                          && digitsOnly(existing.getContactNumber()).equals(targetDigits))
              .findFirst()
              .orElse(null);

      if (duplicateOwner != null) {
        throw new ApiException(
            HttpStatus.CONFLICT,
            "Owner \""
                + duplicateOwner.getFullName()
                + "\" ("
                + duplicateOwner.getContactNumber()
                + ") is already registered. Switch to Existing Owner to add another pet under this owner.",
            "DUPLICATE_OWNER",
            null,
            duplicateOwner.getId());
      }
      resolvedOwnerId = UUID.randomUUID().toString();
    }

    if (petIn == null) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Pet name is required.");
    }
    String petName = required(petIn.petName(), "Pet name");
    String species = required(petIn.species(), "Species");
    if (!VALID_SPECIES.contains(species)) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "Choose Dog, Cat, or Other for species.");
    }
    String sex = safeTrim(petIn.sex());
    if (!VALID_SEX.contains(sex)) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Choose Male or Female for sex.");
    }
    String breed = safeTrim(petIn.breed());
    String color = safeTrim(petIn.color());
    String birthDate = safeTrim(petIn.birthDate());

    // Authoritative backend fee calculation — ignores any client-submitted fee (Checklist §3)
    String registrationType = required(body.registrationType(), "Registration type");
    BigDecimal applicableFee = feeService.calculateFeeForNewRegistration(registrationType);

    String registrationDate = safeTrim(body.registrationDate());
    if (registrationDate.isEmpty()) {
      registrationDate = LocalDate.now().toString();
    }
    if (!ISO_DATE.matcher(registrationDate).matches()) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "Enter a valid registration date (YYYY-MM-DD).");
    }

    String paymentStatus = safeTrim(body.paymentStatus());
    if (!VALID_PAY_STATUS.contains(paymentStatus)) {
      paymentStatus = "Pending";
    }
    String registrationStatus = safeTrim(body.registrationStatus());
    if (!VALID_REG_STATUS.contains(registrationStatus)) {
      registrationStatus = "Active";
    }

    String photoData =
        body.photoData() != null
            ? body.photoData()
            : (petIn.photoData() != null ? petIn.photoData() : "");
    validatePhotoData(photoData);

    // Prevent accidental rapid double-submission for the same existing owner + pet (Checklist §8)
    if (existingMode) {
      final String regDateCheck = registrationDate;
      boolean recentDuplicate =
          registrationRepository.findByOwnerIdWithDetails(resolvedOwnerId).stream()
              .anyMatch(
                  r -> {
                    if (!r.getPet().getPetName().equalsIgnoreCase(petName)
                        || !r.getPet().getSpecies().equalsIgnoreCase(species)
                        || !r.getRegistrationType().equalsIgnoreCase(registrationType)
                        || !r.getRegistrationDate().equals(regDateCheck)) {
                      return false;
                    }
                    try {
                      Instant created = Instant.parse(r.getCreatedAt());
                      return Duration.between(created, Instant.now()).abs().getSeconds() < 15;
                    } catch (Exception ignored) {
                      return false;
                    }
                  });
      if (recentDuplicate) {
        throw new ApiException(
            HttpStatus.CONFLICT,
            "Duplicate submission detected: "
                + petName
                + " was just registered under this owner moments ago.",
            "DUPLICATE_SUBMISSION",
            null,
            resolvedOwnerId);
      }
    }

    String petId = UUID.randomUUID().toString();
    String regNumber = nextRegistrationNumber(registrationDate);
    String codeValue = "REGIPAW:" + regNumber;
    final String finalRegDate = registrationDate;
    final String finalPayStatus = paymentStatus;
    final String finalRegStatus = registrationStatus;

    // Step 1: Commit Owner, Pet, and Registration atomically to MySQL first
    transactionTemplate.executeWithoutResult(
        status -> {
          Owner ownerEntity;
          if (existingMode) {
            ownerEntity = ownerRepository.findById(resolvedOwnerId).orElseThrow();
          } else {
            ownerEntity =
                new Owner(
                    resolvedOwnerId,
                    newOwnerFullName,
                    newOwnerContact,
                    newOwnerEmail,
                    newOwnerAddress,
                    nowIso);
            ownerEntity = ownerRepository.save(ownerEntity);
          }

          Pet petEntity =
              new Pet(
                  petId,
                  ownerEntity,
                  petName,
                  species,
                  breed,
                  sex,
                  color,
                  birthDate,
                  photoData,
                  nowIso);
          petEntity = petRepository.save(petEntity);

          Registration regEntity =
              new Registration(
                  regNumber,
                  petEntity,
                  registrationType.trim(),
                  finalRegDate,
                  applicableFee,
                  finalRegStatus,
                  finalPayStatus,
                  nowIso);
          registrationRepository.save(regEntity);
        });

    // Step 2: Generate QR code only AFTER pet & registration have saved IDs; preserve record if QR fails
    final boolean forceFail = Boolean.TRUE.equals(body.simulateQrFailure());
    transactionTemplate.executeWithoutResult(
        status -> {
          Pet savedPet = petRepository.findById(petId).orElseThrow();
          try {
            if (forceFail) {
              throw new IllegalStateException("Simulated QR generation failure");
            }
            String qrDataUrl = qrCodeService.generateQrDataUrl(codeValue);
            QrCode qr = new QrCode(savedPet, codeValue, "Active", qrDataUrl, nowIso);
            qrCodeRepository.save(qr);
          } catch (Exception ex) {
            QrCode failedQr = new QrCode(savedPet, codeValue, "Failed", "", nowIso);
            qrCodeRepository.save(failedQr);
          }
        });

    return getRecordByPetId(petId);
  }

  public RecordResponse retryQrGeneration(String petId) {
    List<Registration> petRegs = registrationRepository.findByPetIdWithDetails(petId);
    if (petRegs.isEmpty()) {
      throw new ApiException(
          HttpStatus.NOT_FOUND, "Pet registration record not found.");
    }
    Registration reg = petRegs.get(0);
    String codeValue = "REGIPAW:" + reg.getRegistrationNumber();
    String nowIso = Instant.now().toString();

    final String qrDataUrl;
    try {
      qrDataUrl = qrCodeService.generateQrDataUrl(codeValue);
    } catch (Exception ex) {
      throw new ApiException(
          HttpStatus.INTERNAL_SERVER_ERROR, "QR code generation failed: " + ex.getMessage());
    }

    transactionTemplate.executeWithoutResult(
        status -> {
          Pet pet = petRepository.findById(petId).orElseThrow();
          QrCode qr =
              qrCodeRepository
                  .findByPet_Id(petId)
                  .orElseGet(() -> new QrCode(pet, codeValue, "Active", qrDataUrl, nowIso));
          qr.setCodeValue(codeValue);
          qr.setQrStatus("Active");
          qr.setQrDataUrl(qrDataUrl);
          qr.setGeneratedAt(nowIso);
          qrCodeRepository.save(qr);
        });

    return getRecordByPetId(petId);
  }

  public RecordResponse updateRecord(String petId, UpdateRecordRequest body) {
    List<Registration> existingRegs = registrationRepository.findByPetIdWithDetails(petId);
    if (existingRegs.isEmpty()) {
      throw new ApiException(HttpStatus.NOT_FOUND, "Pet record not found.");
    }

    Registration reg = existingRegs.get(0);
    Pet pet = reg.getPet();
    Owner owner = pet.getOwner();

    PetInput petIn = body != null ? body.pet() : null;
    OwnerInput ownerIn = body != null ? body.owner() : null;
    RegistrationUpdateInput regIn = body != null ? body.registration() : null;

    String petName =
        required(
            petIn != null && petIn.petName() != null ? petIn.petName() : pet.getPetName(),
            "Pet name");
    String species =
        required(
            petIn != null && petIn.species() != null ? petIn.species() : pet.getSpecies(),
            "Species");
    if (!VALID_SPECIES.contains(species)) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "Choose Dog, Cat, or Other for species.");
    }
    String sex =
        safeTrim(petIn != null && petIn.sex() != null ? petIn.sex() : pet.getSex());
    if (!VALID_SEX.contains(sex)) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Choose Male or Female for sex.");
    }
    String breed =
        safeTrim(petIn != null && petIn.breed() != null ? petIn.breed() : pet.getBreed());
    String color =
        safeTrim(petIn != null && petIn.color() != null ? petIn.color() : pet.getColor());
    String birthDate =
        safeTrim(
            petIn != null && petIn.birthDate() != null ? petIn.birthDate() : pet.getBirthDate());
    String photoData =
        petIn != null && petIn.photoData() != null ? petIn.photoData() : pet.getPhotoData();
    validatePhotoData(photoData);

    String ownerFullName =
        required(
            ownerIn != null && ownerIn.fullName() != null
                ? ownerIn.fullName()
                : owner.getFullName(),
            "Owner full name");
    String ownerContact =
        validateContactNumber(
            ownerIn != null && ownerIn.contactNumber() != null
                ? ownerIn.contactNumber()
                : owner.getContactNumber());
    String ownerEmail =
        safeTrim(
            ownerIn != null && ownerIn.emailAddress() != null
                ? ownerIn.emailAddress()
                : owner.getEmailAddress());
    String requestedAddr =
        ownerIn != null
            ? (ownerIn.homeAddress() != null ? ownerIn.homeAddress() : ownerIn.address())
            : null;
    String ownerAddress =
        safeTrim(requestedAddr != null ? requestedAddr : owner.getAddress());

    String requestedType =
        regIn != null && regIn.registrationType() != null
            ? regIn.registrationType().trim()
            : reg.getRegistrationType();
    BigDecimal resolvedFee =
        feeService.resolveFeeForUpdate(
            requestedType, reg.getRegistrationType(), reg.getApplicableFee());

    String registrationDate =
        safeTrim(
            regIn != null && regIn.registrationDate() != null
                ? regIn.registrationDate()
                : reg.getRegistrationDate());
    if (!ISO_DATE.matcher(registrationDate).matches()) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "Enter a valid registration date (YYYY-MM-DD).");
    }

    String registrationStatus =
        regIn != null && regIn.registrationStatus() != null
            ? regIn.registrationStatus()
            : reg.getRegistrationStatus();
    if (!VALID_REG_STATUS.contains(registrationStatus)) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid registration status.");
    }

    String paymentStatus =
        regIn != null && regIn.paymentStatus() != null
            ? regIn.paymentStatus()
            : reg.getPaymentStatus();
    if (!VALID_PAY_STATUS.contains(paymentStatus)) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid payment status.");
    }

    transactionTemplate.executeWithoutResult(
        status -> {
          owner.setFullName(ownerFullName);
          owner.setContactNumber(ownerContact);
          owner.setEmailAddress(ownerEmail);
          owner.setAddress(ownerAddress);
          ownerRepository.save(owner);

          pet.setPetName(petName);
          pet.setSpecies(species);
          pet.setBreed(breed);
          pet.setSex(sex);
          pet.setColor(color);
          pet.setBirthDate(birthDate);
          pet.setPhotoData(photoData);
          petRepository.save(pet);

          reg.setRegistrationType(requestedType);
          reg.setRegistrationDate(registrationDate);
          reg.setApplicableFee(resolvedFee);
          reg.setRegistrationStatus(registrationStatus);
          reg.setPaymentStatus(paymentStatus);
          registrationRepository.save(reg);
        });

    return getRecordByPetId(petId);
  }

  public DeleteRecordResponse deleteRecord(String petId) {
    RecordResponse current = getRecordByPetId(petId);
    if (current == null) {
      throw new ApiException(HttpStatus.NOT_FOUND, "Pet record not found.");
    }

    Boolean ownerDeleted =
        transactionTemplate.execute(
            status -> {
              qrCodeRepository.deleteByPet_Id(petId);
              registrationRepository.deleteByPet_Id(petId);
              petRepository.deleteById(petId);
              petRepository.flush();

              long remaining = petRepository.countByOwner_Id(current.ownerId());
              if (remaining == 0L) {
                ownerRepository.deleteById(current.ownerId());
                return true;
              }
              return false;
            });

    return new DeleteRecordResponse(
        true,
        current.petId(),
        current.petName(),
        current.ownerId(),
        current.ownerName(),
        current.registrationNumber(),
        Boolean.TRUE.equals(ownerDeleted));
  }

  private String[] normalizeQrLookupInput(String rawCode) {
    String trimmed = safeTrim(rawCode);
    if (trimmed.isEmpty()) {
      return new String[] {"", ""};
    }

    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        JsonNode node = objectMapper.readTree(trimmed);
        String val =
            node.hasNonNull("codeValue")
                ? node.get("codeValue").asText()
                : (node.hasNonNull("registrationNumber")
                    ? node.get("registrationNumber").asText()
                    : "");
        if (!val.isBlank()) {
          return normalizeQrLookupInput(val);
        }
      } catch (Exception ignored) {
        // fall through
      }
    }

    Matcher matcher = RP_NUMBER.matcher(trimmed);
    if (matcher.find()) {
      String regNumber = matcher.group(0).toUpperCase(Locale.ROOT);
      return new String[] {"REGIPAW:" + regNumber, regNumber};
    }

    return new String[] {trimmed, trimmed.toUpperCase(Locale.ROOT)};
  }

  public RecordResponse lookupQrCode(String rawCode) {
    String[] normalized = normalizeQrLookupInput(rawCode);
    String codeValue = normalized[0];
    String regNumber = normalized[1];

    if (codeValue.isEmpty()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Provide or scan a RegiPaw QR code.");
    }

    List<Registration> matches =
        registrationRepository.findByQrOrRegNumber(codeValue, regNumber);
    if (matches.isEmpty()) {
      throw new ApiException(
          HttpStatus.NOT_FOUND,
          "Invalid or unavailable QR code. No linked pet registration record was found.",
          "QR_NOT_FOUND",
          null,
          null);
    }

    Registration matched = matches.get(0);
    QrCode qr = matched.getPet().getQrCode();
    String qrStatus = qr != null ? qr.getQrStatus() : "Pending";
    if (!"Active".equalsIgnoreCase(qrStatus)) {
      throw new ApiException(
          HttpStatus.CONFLICT,
          "QR code for "
              + matched.getRegistrationNumber()
              + " is currently "
              + qrStatus
              + " and unavailable for active verification.",
          "QR_INACTIVE",
          matched.getPet().getId(),
          matched.getPet().getOwner().getId());
    }

    return getRecordByPetId(matched.getPet().getId());
  }
}
