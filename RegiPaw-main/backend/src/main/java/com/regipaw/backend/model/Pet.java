package com.regipaw.backend.model;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "pets")
public class Pet {

  @Id
  @Column(name = "id", length = 36, nullable = false)
  private String id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "owner_id", nullable = false)
  private Owner owner;

  @Column(name = "pet_name", nullable = false, length = 160)
  private String petName;

  @Column(name = "species", nullable = false, length = 40)
  private String species;

  @Column(name = "breed", nullable = false, length = 140)
  private String breed = "";

  @Column(name = "sex", nullable = false, length = 24)
  private String sex = "";

  @Column(name = "color", nullable = false, length = 180)
  private String color = "";

  @Column(name = "birth_date", nullable = false, length = 80)
  private String birthDate = "";

  @Column(name = "photo_data", nullable = false, columnDefinition = "LONGTEXT")
  private String photoData = "";

  @Column(name = "created_at", nullable = false, length = 40)
  private String createdAt;

  @OneToMany(mappedBy = "pet", cascade = CascadeType.ALL)
  private List<Registration> registrations = new ArrayList<>();

  @OneToOne(mappedBy = "pet", cascade = CascadeType.ALL)
  private QrCode qrCode;

  public Pet() {}

  public Pet(
      String id,
      Owner owner,
      String petName,
      String species,
      String breed,
      String sex,
      String color,
      String birthDate,
      String photoData,
      String createdAt) {
    this.id = id;
    this.owner = owner;
    this.petName = petName;
    this.species = species;
    this.breed = breed != null ? breed : "";
    this.sex = sex != null ? sex : "";
    this.color = color != null ? color : "";
    this.birthDate = birthDate != null ? birthDate : "";
    this.photoData = photoData != null ? photoData : "";
    this.createdAt = createdAt;
  }

  public String getId() {
    return id;
  }

  public void setId(String id) {
    this.id = id;
  }

  public Owner getOwner() {
    return owner;
  }

  public void setOwner(Owner owner) {
    this.owner = owner;
  }

  public String getPetName() {
    return petName;
  }

  public void setPetName(String petName) {
    this.petName = petName;
  }

  public String getSpecies() {
    return species;
  }

  public void setSpecies(String species) {
    this.species = species;
  }

  public String getBreed() {
    return breed;
  }

  public void setBreed(String breed) {
    this.breed = breed != null ? breed : "";
  }

  public String getSex() {
    return sex;
  }

  public void setSex(String sex) {
    this.sex = sex != null ? sex : "";
  }

  public String getColor() {
    return color;
  }

  public void setColor(String color) {
    this.color = color != null ? color : "";
  }

  public String getBirthDate() {
    return birthDate;
  }

  public void setBirthDate(String birthDate) {
    this.birthDate = birthDate != null ? birthDate : "";
  }

  public String getPhotoData() {
    return photoData;
  }

  public void setPhotoData(String photoData) {
    this.photoData = photoData != null ? photoData : "";
  }

  public String getCreatedAt() {
    return createdAt;
  }

  public void setCreatedAt(String createdAt) {
    this.createdAt = createdAt;
  }

  public List<Registration> getRegistrations() {
    return registrations;
  }

  public void setRegistrations(List<Registration> registrations) {
    this.registrations = registrations;
  }

  public QrCode getQrCode() {
    return qrCode;
  }

  public void setQrCode(QrCode qrCode) {
    this.qrCode = qrCode;
  }
}
