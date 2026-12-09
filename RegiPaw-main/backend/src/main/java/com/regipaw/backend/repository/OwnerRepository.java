package com.regipaw.backend.repository;

import com.regipaw.backend.model.Owner;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OwnerRepository extends JpaRepository<Owner, String> {

  List<Owner> findAllByOrderByFullNameAsc();
}
