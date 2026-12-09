package com.regipaw.backend.repository;

import com.regipaw.backend.model.Pet;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PetRepository extends JpaRepository<Pet, String> {

  long countByOwner_Id(String ownerId);
}
