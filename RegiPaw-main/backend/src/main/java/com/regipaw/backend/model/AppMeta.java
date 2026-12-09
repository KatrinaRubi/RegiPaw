package com.regipaw.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "app_meta")
public class AppMeta {

  @Id
  @Column(name = "meta_key", length = 64, nullable = false)
  private String metaKey;

  @Column(name = "meta_value", nullable = false, length = 255)
  private String metaValue;

  public AppMeta() {}

  public AppMeta(String metaKey, String metaValue) {
    this.metaKey = metaKey;
    this.metaValue = metaValue;
  }

  public String getMetaKey() {
    return metaKey;
  }

  public void setMetaKey(String metaKey) {
    this.metaKey = metaKey;
  }

  public String getMetaValue() {
    return metaValue;
  }

  public void setMetaValue(String metaValue) {
    this.metaValue = metaValue;
  }
}
