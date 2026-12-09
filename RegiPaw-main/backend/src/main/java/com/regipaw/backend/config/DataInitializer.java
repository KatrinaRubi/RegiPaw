package com.regipaw.backend.config;

import com.regipaw.backend.model.AppMeta;
import com.regipaw.backend.model.Owner;
import com.regipaw.backend.model.Pet;
import com.regipaw.backend.model.QrCode;
import com.regipaw.backend.model.Registration;
import com.regipaw.backend.repository.AppMetaRepository;
import com.regipaw.backend.repository.OwnerRepository;
import com.regipaw.backend.repository.PetRepository;
import com.regipaw.backend.repository.QrCodeRepository;
import com.regipaw.backend.repository.RegistrationRepository;
import com.regipaw.backend.service.QrCodeService;
import java.math.BigDecimal;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

@Component
public class DataInitializer implements CommandLineRunner {

  private static final String SEED_KEY = "mysql_historical_seed_v1";
  private static final String FEE_MIGRATION_KEY = "migrate_legacy_fees_v1";

  private final AppMetaRepository appMetaRepository;
  private final OwnerRepository ownerRepository;
  private final PetRepository petRepository;
  private final RegistrationRepository registrationRepository;
  private final QrCodeRepository qrCodeRepository;
  private final QrCodeService qrCodeService;
  private final TransactionTemplate transactionTemplate;

  public DataInitializer(
      AppMetaRepository appMetaRepository,
      OwnerRepository ownerRepository,
      PetRepository petRepository,
      RegistrationRepository registrationRepository,
      QrCodeRepository qrCodeRepository,
      QrCodeService qrCodeService,
      TransactionTemplate transactionTemplate) {
    this.appMetaRepository = appMetaRepository;
    this.ownerRepository = ownerRepository;
    this.petRepository = petRepository;
    this.registrationRepository = registrationRepository;
    this.qrCodeRepository = qrCodeRepository;
    this.qrCodeService = qrCodeService;
    this.transactionTemplate = transactionTemplate;
  }

  @Override
  public void run(String... args) throws Exception {
    if (!appMetaRepository.existsById(SEED_KEY)) {
      String kochiQr = qrCodeService.generateQrDataUrl("REGIPAW:RP-2026-000001");
      String miloQr = qrCodeService.generateQrDataUrl("REGIPAW:RP-2025-004182");
      String bantayQr = qrCodeService.generateQrDataUrl("REGIPAW:RP-2025-004185");
      String lunaQr = qrCodeService.generateQrDataUrl("REGIPAW:RP-2025-003947");

      transactionTemplate.executeWithoutResult(
          status -> {
            if (registrationRepository.count() == 0L) {
              Owner alex =
                  ownerRepository.save(
                      new Owner(
                          "e26953ed-c84b-4726-acdc-2b12d1f99ff1",
                          "Alex Santos",
                          "0934873453",
                          "",
                          "15J Lapu Lapu City",
                          "2026-11-29T11:39:12.967Z"));

              Owner maria =
                  ownerRepository.save(
                      new Owner(
                          "417301bc-4d01-4c02-ac55-3655ebd2598e",
                          "Maria L. Santos",
                          "0917 654 3210",
                          "maria.santos@example.com",
                          "Mabolo, Cebu City",
                          "2026-11-29T12:22:19.538Z"));

              Owner jose =
                  ownerRepository.save(
                      new Owner(
                          "8e69771b-48a0-476f-b7cb-4be7dedbdc50",
                          "Jose R. Villamor",
                          "0926 178 3942",
                          "jose.villamor@example.com",
                          "Lahug, Cebu City",
                          "2026-11-29T12:22:19.538Z"));

              Pet kochi =
                  petRepository.save(
                      new Pet(
                          "7d233455-726c-4dea-be23-1436a4ef343b",
                          alex,
                          "Kochi",
                          "Dog",
                          "Pomeranian",
                          "Female",
                          "brown whitey",
                          "2003-12-22",
                          "",
                          "2026-11-29T11:39:12.967Z"));

              Pet milo =
                  petRepository.save(
                      new Pet(
                          "a90c5574-f729-426d-bccd-27a229b4e598",
                          maria,
                          "Milo",
                          "Dog",
                          "Aspin",
                          "Male",
                          "Brown/White",
                          "2023-01-14",
                          "",
                          "2026-11-29T12:22:19.538Z"));

              Pet bantay =
                  petRepository.save(
                      new Pet(
                          "5d76b6e8-49ea-4890-86d8-5f2d795c8280",
                          maria,
                          "Bantay",
                          "Dog",
                          "Aspin",
                          "Male",
                          "Brown with white chest",
                          "2023-03-15",
                          "",
                          "2026-11-29T12:22:19.538Z"));

              Pet luna =
                  petRepository.save(
                      new Pet(
                          "6ae5a417-766c-432d-8b43-ca83ec7dd813",
                          jose,
                          "Luna",
                          "Cat",
                          "Domestic shorthair",
                          "Female",
                          "Calico",
                          "2022-08-10",
                          "",
                          "2026-11-29T12:22:19.538Z"));

              registrationRepository.save(
                  new Registration(
                      "RP-2026-000001",
                      kochi,
                      "Annual Registration",
                      "2026-11-29",
                      new BigDecimal("200.00"),
                      "Active",
                      "Paid",
                      "2026-11-29T11:39:12.967Z"));

              registrationRepository.save(
                  new Registration(
                      "RP-2025-004182",
                      milo,
                      "Annual Registration",
                      "2025-06-24",
                      new BigDecimal("200.00"),
                      "Active",
                      "Paid",
                      "2026-11-29T12:22:19.538Z"));

              registrationRepository.save(
                  new Registration(
                      "RP-2025-004185",
                      bantay,
                      "Annual Registration",
                      "2025-06-24",
                      new BigDecimal("200.00"),
                      "Active",
                      "Unpaid",
                      "2026-11-29T12:22:19.538Z"));

              registrationRepository.save(
                  new Registration(
                      "RP-2025-003947",
                      luna,
                      "Perpetual Registration",
                      "2025-06-24",
                      new BigDecimal("600.00"),
                      "Active",
                      "Paid",
                      "2026-11-29T12:22:19.538Z"));

              qrCodeRepository.save(
                  new QrCode(
                      kochi,
                      "REGIPAW:RP-2026-000001",
                      "Active",
                      kochiQr,
                      "2026-11-29T11:39:12.967Z"));
              qrCodeRepository.save(
                  new QrCode(
                      milo,
                      "REGIPAW:RP-2025-004182",
                      "Active",
                      miloQr,
                      "2026-11-29T12:22:19.538Z"));
              qrCodeRepository.save(
                  new QrCode(
                      bantay,
                      "REGIPAW:RP-2025-004185",
                      "Active",
                      bantayQr,
                      "2026-11-29T12:22:19.538Z"));
              qrCodeRepository.save(
                  new QrCode(
                      luna,
                      "REGIPAW:RP-2025-003947",
                      "Active",
                      lunaQr,
                      "2026-11-29T12:22:19.538Z"));
            }

            appMetaRepository.save(new AppMeta(SEED_KEY, "1"));
          });
    }

    if (!appMetaRepository.existsById(FEE_MIGRATION_KEY)) {
      transactionTemplate.executeWithoutResult(
          status -> {
            registrationRepository
                .findAll()
                .forEach(
                    reg -> {
                      if ("New registration".equalsIgnoreCase(reg.getRegistrationType())) {
                        reg.setRegistrationType("Annual Registration");
                        reg.setApplicableFee(new BigDecimal("200.00"));
                        registrationRepository.save(reg);
                      } else if ("Renewal".equalsIgnoreCase(reg.getRegistrationType())) {
                        reg.setRegistrationType("Perpetual Registration");
                        reg.setApplicableFee(new BigDecimal("600.00"));
                        registrationRepository.save(reg);
                      }
                    });
            appMetaRepository.save(new AppMeta(FEE_MIGRATION_KEY, "1"));
          });
    }
  }
}
