package com.mobility.driverservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class BankAccountRequest {

    @NotBlank(message = "Payout mode is required")
    @Pattern(
        regexp = "^(bank|upi)$",
        message = "Payout mode must be bank or upi"
    )
    private String mode;

    @Size(max = 120, message = "Account holder name is too long")
    private String accountHolder;

    @Pattern(
        regexp = "^[0-9]{1,34}$",
        message = "Account number must contain 1 to 34 digits"
    )
    private String accountNumber;

    @Pattern(
        regexp = "^[A-Za-z]{4}0[A-Za-z0-9]{6}$",
        message = "Invalid IFSC code"
    )
    private String ifscCode;

    @Size(max = 120)
    private String bankName;

    @Size(max = 120)
    private String branchName;

    @Size(max = 100)
    @Pattern(
        regexp = "^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+$",
        message = "Invalid UPI ID"
    )
    private String upiId;

    public String getMode() {
        return mode;
    }

    public void setMode(String mode) {
        this.mode = mode;
    }

    public String getAccountHolder() {
        return accountHolder;
    }

    public void setAccountHolder(String accountHolder) {
        this.accountHolder = accountHolder;
    }

    public String getAccountNumber() {
        return accountNumber;
    }

    public void setAccountNumber(String accountNumber) {
        this.accountNumber = accountNumber;
    }

    public String getIfscCode() {
        return ifscCode;
    }

    public void setIfscCode(String ifscCode) {
        this.ifscCode = ifscCode;
    }

    public String getBankName() {
        return bankName;
    }

    public void setBankName(String bankName) {
        this.bankName = bankName;
    }

    public String getBranchName() {
        return branchName;
    }

    public void setBranchName(String branchName) {
        this.branchName = branchName;
    }

    public String getUpiId() {
        return upiId;
    }

    public void setUpiId(String upiId) {
        this.upiId = upiId;
    }
}