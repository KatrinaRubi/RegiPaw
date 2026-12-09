package com.regipaw.backend.model;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "owners")
public class Owner {

  @Id
  @Column(name = "id", length = 36, nullable = false)
  private String id;

  @Column(name = "full_name", nullable = false, length = 180)
  private String fullName;

  @Column(name = "contact_number", nullable = false, length = 64)
  private String contactNumber;

  @Column(name = "email_address", nullable = false, length = 180)
  private String emailAddress = "";

  @Column(name = "address", nullable = false, length = 320)
  private String address = "";

  @Column(name = "created_at", nullable = false, length = 40)
  private String createdAt;

  @OneToMany(mappedBy = "owner", cascade = CascadeType.ALL)
  private List<Pet> pets = new ArrayList<>();

  public Owner() {}

  public Owner(
      String id,
      String fullName,
      String contactNumber,
      String emailAddress,
      String address,
      String createdAt) {
    this.id = id;
    this.fullName = fullName;
    this.contactNumber = contactNumber;
    this.emailAddress = emailAddress != null ? emailAddress : "";
    this.address = address != null ? address : "";
    this.createdAt = createdAt;
  }

  public String getId() {
    return id;
  }

  public void setId(String id) {
    this.id = id;
  }

  public String getFullName() {
    return fullName;
  }

  public void setFullName(String fullName) {
    this.fullName = fullName;
  }

  public String getContactNumber() {
    return contactNumber;
  }

  public void setContactNumber(String contactNumber) {
    this.contactNumber = contactNumber;
  }

  public String getEmailAddress() {
    return emailAddress;
  }

  public void setEmailAddress(String emailAddress) {
    this.emailAddress = emailAddress != null ? emailAddress : "";
  }

  public String getAddress() {
    return address;
  }

  public void setAddress(String address) {
    this.address = address != null ? address : "";
  }

  public String getCreatedAt() {
    return createdAt;
  }

  public void setCreatedAt(String createdAt) {
    this.createdAt = createdAt;
  }

  public List<Pet> getPets() {
    return pets;
  }

  public void setPets(List<Pet> pets) {
    this.pets = pets;
  }
}
