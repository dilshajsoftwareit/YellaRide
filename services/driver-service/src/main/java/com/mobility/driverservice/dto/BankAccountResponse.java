package com.mobility.driverservice.dto;

public class BankAccountResponse {

    private String mode;
    private String accountHolder;
    private String maskedAccountNumber;
    private String ifscCode;
    private String bankName;
    private String branchName;
    private String maskedUpiId;
    private boolean verified;

    public BankAccountResponse() {
    }

    public BankAccountResponse(
            String mode,
            String accountHolder,
            String maskedAccountNumber,
            String ifscCode,
            String bankName,
            String branchName,
            String maskedUpiId,
            boolean verified) {

        this.mode = mode;
        this.accountHolder = accountHolder;
        this.maskedAccountNumber = maskedAccountNumber;
        this.ifscCode = ifscCode;
        this.bankName = bankName;
        this.branchName = branchName;
        this.maskedUpiId = maskedUpiId;
        this.verified = verified;
    }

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

    public String getMaskedAccountNumber() {
        return maskedAccountNumber;
    }

    public void setMaskedAccountNumber(String maskedAccountNumber) {
        this.maskedAccountNumber = maskedAccountNumber;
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

    public String getMaskedUpiId() {
        return maskedUpiId;
    }

    public void setMaskedUpiId(String maskedUpiId) {
        this.maskedUpiId = maskedUpiId;
    }

    public boolean isVerified() {
        return verified;
    }

    public void setVerified(boolean verified) {
        this.verified = verified;
    }
}