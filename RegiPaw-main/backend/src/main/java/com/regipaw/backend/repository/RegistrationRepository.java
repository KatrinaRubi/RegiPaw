package com.regipaw.backend.repository;

import com.regipaw.backend.model.Registration;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RegistrationRepository extends JpaRepository<Registration, Long> {

  boolean existsByRegistrationNumber(String registrationNumber);

  Optional<Registration> findTopByOrderByIdDesc();

  @Query(
      """
      SELECT r FROM Registration r
      JOIN FETCH r.pet p
      JOIN FETCH p.owner o
      LEFT JOIN FETCH p.qrCode q
      ORDER BY r.id DESC
      """)
  List<Registration> findAllWithDetails();

  @Query(
      """
      SELECT r FROM Registration r
      JOIN FETCH r.pet p
      JOIN FETCH p.owner o
      LEFT JOIN FETCH p.qrCode q
      WHERE p.id = :petId
      ORDER BY r.id DESC
      """)
  List<Registration> findByPetIdWithDetails(@Param("petId") String petId);

  @Query(
      """
      SELECT r FROM Registration r
      JOIN FETCH r.pet p
      JOIN FETCH p.owner o
      LEFT JOIN FETCH p.qrCode q
      WHERE o.id = :ownerId
      ORDER BY r.id DESC
      """)
  List<Registration> findByOwnerIdWithDetails(@Param("ownerId") String ownerId);

  @Query(
      """
      SELECT r FROM Registration r
      JOIN FETCH r.pet p
      JOIN FETCH p.owner o
      LEFT JOIN FETCH p.qrCode q
      WHERE UPPER(q.codeValue) = UPPER(:codeValue)
         OR UPPER(r.registrationNumber) = UPPER(:regNumber)
      ORDER BY r.id DESC
      """)
  List<Registration> findByQrOrRegNumber(
      @Param("codeValue") String codeValue, @Param("regNumber") String regNumber);

  void deleteByPet_Id(String petId);
}
