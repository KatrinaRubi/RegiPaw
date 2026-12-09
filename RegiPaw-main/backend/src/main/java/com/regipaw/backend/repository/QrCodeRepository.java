package com.regipaw.backend.repository;

import com.regipaw.backend.model.QrCode;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface QrCodeRepository extends JpaRepository<QrCode, Long> {

  Optional<QrCode> findByPet_Id(String petId);

  void deleteByPet_Id(String petId);
}
