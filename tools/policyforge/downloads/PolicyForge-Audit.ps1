<#PSScriptInfo

.VERSION 1.3.0

.GUID 7c94b2d8-4a1f-4e6c-9b3a-8e2f5c1d7a04

.AUTHOR Ossama Hashim

.COMPANYNAME SamoTech

.COPYRIGHT (c) 2026 Ossama Hashim. Released under the MIT License.

.TAGS Windows Security GPO GroupPolicy Audit Hardening Baseline ReadOnly PolicyForge

.LICENSEURI https://github.com/SamoTech/PolicyForge/blob/main/LICENSE

.PROJECTURI https://ossama-hashim.cv/tools/policyforge/tool/

.RELEASENOTES
v1.3.0: Expanded read-only coverage to 123 PolicyForge policies (237 registry checks + 12 read-only secedit Account Policy checks) out of 232 documented policies. Strictly read-only: makes zero changes to Windows.

#>

<#
.SYNOPSIS
  PolicyForge Audit v1.3.0 - READ-ONLY Windows security baseline check.
.DESCRIPTION
  Compares this PC against 123 PolicyForge policies (237 registry checks and 12
  read-only secedit Account Policy checks) out of 232 documented policies. Makes NO changes
  to your system. Produces a console summary, a CSV and an HTML report. Run as a normal user for
  registry checks; run as Administrator for full HKLM and secedit Account Policy visibility.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\PolicyForge-Audit.ps1
.EXAMPLE
  Install-Script -Name PolicyForge-Audit -Scope CurrentUser; PolicyForge-Audit.ps1
.NOTES
  Version 1.3.0 - https://ossama-hashim.cv/tools/policyforge/tool/ - https://github.com/SamoTech/PolicyForge
#>
[CmdletBinding()]
param(
  [string]$OutDir = [Environment]::GetFolderPath('Desktop'),
  [switch]$NoOpen
)

$ErrorActionPreference = 'Stop'
if (-not $OutDir -or -not (Test-Path $OutDir)) { $OutDir = $env:TEMP }

$isAdmin = $false
try {
  $idObj = [Security.Principal.WindowsIdentity]::GetCurrent()
  $isAdmin = ([Security.Principal.WindowsPrincipal]$idObj).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
} catch { $isAdmin = $false }

$seceditMap = @{}
if ($isAdmin) {
  $tmpInf = Join-Path $env:TEMP ("pf-secedit-" + [guid]::NewGuid().ToString('N') + ".inf")
  try {
    & secedit.exe /export /cfg $tmpInf /areas SECURITYPOLICY /quiet | Out-Null
    if (Test-Path $tmpInf) {
      $inSysAccess = $false
      foreach ($line in (Get-Content -Path $tmpInf -ErrorAction SilentlyContinue)) {
        if ($line -match '^\s*\[(.+)\]\s*$') {
          $inSysAccess = ($Matches[1] -eq 'System Access')
          continue
        }
        if ($inSysAccess -and $line -match '^\s*([A-Za-z0-9_]+)\s*=\s*(.+?)\s*$') {
          $seceditMap[$Matches[1].ToLowerInvariant()] = $Matches[2].Trim()
        }
      }
    }
  } catch {
    $seceditMap = @{}
  } finally {
    if (Test-Path $tmpInf) { Remove-Item -Path $tmpInf -Force -ErrorAction SilentlyContinue }
  }
}

$checks = @(
  @('ACC-009', 'Windows LAPS Deployment & Hardening', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\LAPS\Config', 'BackupDirectory', 'DWord', '2', 'eq'),
  @('ACC-009', 'Windows LAPS Deployment & Hardening', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\LAPS\Config', 'PasswordComplexity', 'DWord', '4', 'eq'),
  @('ACC-009', 'Windows LAPS Deployment & Hardening', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\LAPS\Config', 'PasswordLength', 'DWord', '15', 'eq'),
  @('ACC-009', 'Windows LAPS Deployment & Hardening', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\LAPS\Config', 'PasswordExpirationProtectionEnabled', 'DWord', '1', 'eq'),
  @('ACC-009', 'Windows LAPS Deployment & Hardening', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\LAPS\Config', 'ADPasswordEncryptionEnabled', 'DWord', '1', 'eq'),
  @('AD-002', 'Enforce LDAP Channel Binding on Domain Controllers', 'Critical', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Services\NTDS\Parameters', 'LdapEnforceChannelBinding', 'DWord', '2', 'eq'),
  @('AD-006', 'Enforce Strong Certificate Mapping on Domain Controllers (KB5014754)', 'Critical', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Services\Kdc', 'StrongCertificateBindingEnforcement', 'DWord', '2', 'eq'),
  @('ASR-001', 'Block Abuse of Exploited Vulnerable Signed Drivers', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\ASR\Rules', '56a863a9-875e-4185-98a7-b882c64b5ce5', 'String', '1', 'eq'),
  @('CRED-001', 'Enable Microsoft LAPS (Local Administrator Password Solution)', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\LAPS', 'BackupDirectory', 'DWord', '1', 'eq'),
  @('CRED-002', 'Disable WDigest Authentication (Plaintext Credentials in Memory)', 'Critical', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\SecurityProviders\WDigest', 'UseLogonCredential', 'DWord', '0', 'eq'),
  @('CRED-003', 'Enable LSA Protection (RunAsPPL)', 'Critical', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\Lsa', 'RunAsPPL', 'DWord', '1', 'eq'),
  @('CRED-004', 'Enable Windows Defender Credential Guard', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DeviceGuard', 'EnableVirtualizationBasedSecurity', 'DWord', '1', 'eq'),
  @('CRED-005', 'Block NTLMv1 Authentication', 'Critical', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\Lsa', 'LmCompatibilityLevel', 'DWord', '5', 'eq'),
  @('DEF-001', 'Enable Microsoft Defender Real-Time Protection', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Real-Time Protection', 'DisableRealtimeMonitoring', 'DWord', '0', 'eq'),
  @('DEF-008', 'Enable Tamper Protection', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows Defender', 'TamperProtection', 'DWord', '5', 'eq'),
  @('OFFICE-002', 'Block Macros from Internet-Originated Office Files', 'Critical', 'Registry', 'HKCU:\SOFTWARE\Policies\Microsoft\Office\16.0\excel\security', 'blockcontentexecutionfrominternet', 'DWord', '1', 'eq'),
  @('PRINT-001', 'Disable Windows Print Spooler Service (Where Not Needed)', 'Critical', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Services\Spooler', 'Start', 'DWord', '4', 'eq'),
  @('PRINT-002', 'Restrict Point and Print to Approved Servers Only', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows NT\Printers\PointAndPrint', 'Restricted', 'DWord', '1', 'eq'),
  @('PRINT-003', 'Disable Print Spooler Remote RPC Connections', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows NT\Printers', 'RegisterSpoolerRemoteRpcEndPoint', 'DWord', '2', 'eq'),
  @('SMB-004', 'Enable SMB Signing (Server)', 'Critical', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Services\LanmanServer\Parameters', 'RequireSecuritySignature', 'DWord', '1', 'eq'),
  @('WDA-001', 'Enable Real-Time Protection (All Components)', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Real-Time Protection', 'DisableBehaviorMonitoring', 'DWord', '0', 'eq'),
  @('WDA-001', 'Enable Real-Time Protection (All Components)', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Real-Time Protection', 'DisableOnAccessProtection', 'DWord', '0', 'eq'),
  @('WDA-001', 'Enable Real-Time Protection (All Components)', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Real-Time Protection', 'DisableScanOnRealtimeEnable', 'DWord', '0', 'eq'),
  @('WDA-001', 'Enable Real-Time Protection (All Components)', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Real-Time Protection', 'DisableIOAVProtection', 'DWord', '0', 'eq'),
  @('WDA-001', 'Enable Real-Time Protection (All Components)', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Real-Time Protection', 'RealtimeScanDirection', 'DWord', '0', 'eq'),
  @('WDA-003', 'Enable Tamper Protection', 'Critical', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows Defender\Features', 'TamperProtection', 'DWord', '5', 'eq'),
  @('WIN-SECURITY-002', 'Disable SMBv1 Protocol', 'Critical', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Services\LanmanServer\Parameters', 'SMB1', 'DWord', '0', 'eq'),
  @('WIN-SECURITY-006', 'Enable Windows Defender Credential Guard', 'Critical', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\DeviceGuard', 'EnableVirtualizationBasedSecurity', 'DWord', '1', 'eq'),
  @('WIN-SECURITY-006', 'Enable Windows Defender Credential Guard', 'Critical', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\DeviceGuard', 'RequirePlatformSecurityFeatures', 'DWord', '3', 'eq'),
  @('WIN-SECURITY-006', 'Enable Windows Defender Credential Guard', 'Critical', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\DeviceGuard', 'LsaCfgFlags', 'DWord', '1', 'eq'),
  @('WIN-SECURITY-013', 'Require NLA for Remote Desktop', 'Critical', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server\WinStations\RDP-Tcp', 'UserAuthentication', 'DWord', '1', 'eq'),
  @('WIN-SECURITY-013', 'Require NLA for Remote Desktop', 'Critical', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server\WinStations\RDP-Tcp', 'SecurityLayer', 'DWord', '2', 'eq'),
  @('AD-001', 'Enforce LDAP Server Signing on Domain Controllers', 'High', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Services\NTDS\Parameters', 'LDAPServerIntegrity', 'DWord', '2', 'eq'),
  @('AD-004', 'Block Anonymous Enumeration of SAM Accounts', 'High', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\Lsa', 'RestrictAnonymousSAM', 'DWord', '1', 'eq'),
  @('AD-005', 'Require Kerberos AES Encryption & Disable RC4/DES', 'High', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System\Kerberos\Parameters', 'SupportedEncryptionTypes', 'DWord', '2147483640', 'eq'),
  @('ASR-003', 'Block Office Applications from Creating Child Processes', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\ASR\Rules', 'd4f940ab-401b-4efc-aadc-ad5f3c50688a', 'DWord', '1', 'eq'),
  @('AUDIT-004', 'PowerShell Script Block Logging', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell\ScriptBlockLogging', 'EnableScriptBlockLogging', 'DWord', '1', 'eq'),
  @('AUDIT-004', 'PowerShell Script Block Logging', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell\ScriptBlockLogging', 'EnableScriptBlockInvocationLogging', 'DWord', '1', 'eq'),
  @('AUDIT-004', 'PowerShell Script Block Logging', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell\ScriptBlockLogging', 'EnableTranscripting', 'DWord', '1', 'eq'),
  @('AUDIT-004', 'PowerShell Script Block Logging', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell\ScriptBlockLogging', 'EnableInvocationHeader', 'DWord', '1', 'eq'),
  @('AUDIT-004', 'PowerShell Script Block Logging', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell\ScriptBlockLogging', 'OutputDirectory', 'String', '\\\\logserver\\PSTranscripts', 'eq'),
  @('AUDIT-004', 'PowerShell Script Block Logging', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell\ScriptBlockLogging', 'EnableModuleLogging', 'DWord', '1', 'eq'),
  @('BL-001', 'Require TPM + PIN Pre-Boot Authentication', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\FVE', 'EnableBDEWithNoTPM', 'DWord', '0', 'eq'),
  @('BL-001', 'Require TPM + PIN Pre-Boot Authentication', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\FVE', 'UseTPM', 'DWord', '0', 'eq'),
  @('BL-001', 'Require TPM + PIN Pre-Boot Authentication', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\FVE', 'UseTPMPIN', 'DWord', '1', 'eq'),
  @('BL-001', 'Require TPM + PIN Pre-Boot Authentication', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\FVE', 'UseTPMKey', 'DWord', '0', 'eq'),
  @('BL-001', 'Require TPM + PIN Pre-Boot Authentication', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\FVE', 'UseTPMKeyPIN', 'DWord', '0', 'eq'),
  @('BL-001', 'Require TPM + PIN Pre-Boot Authentication', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\FVE', 'MinimumPIN', 'DWord', '6', 'eq'),
  @('CRED-006', 'Restrict NTLM: Block Outbound NTLM to Remote Servers', 'High', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\Lsa\MSV1_0', 'RestrictSendingNTLMTraffic', 'DWord', '2', 'eq'),
  @('CRED-008', 'Disable Credential Caching (DomainCachedCredentials)', 'High', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon', 'CachedLogonsCount', 'String', '0', 'eq'),
  @('DEF-004', 'Enable Network Protection', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\Network Protection', 'EnableNetworkProtection', 'DWord', '1', 'eq'),
  @('DEF-005', 'Configure Attack Surface Reduction (ASR) Rules', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\ASR\Rules', 'BE9BA2D9-...', 'DWord', '1', 'eq'),
  @('DEF-006', 'Enable Controlled Folder Access', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\Controlled Folder Access', 'EnableControlledFolderAccess', 'DWord', '1', 'eq'),
  @('EDGE-003', 'Enforce Microsoft Defender SmartScreen in Edge', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'SmartScreenEnabled', 'DWord', '1', 'eq'),
  @('EDGE-003', 'Enforce Microsoft Defender SmartScreen in Edge', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'SmartScreenPuaEnabled', 'DWord', '1', 'eq'),
  @('EDGE-003', 'Enforce Microsoft Defender SmartScreen in Edge', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'PreventSmartScreenPromptOverride', 'DWord', '1', 'eq'),
  @('EDGE-003', 'Enforce Microsoft Defender SmartScreen in Edge', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'PreventSmartScreenPromptOverrideForFiles', 'DWord', '1', 'eq'),
  @('EDGE-010', 'Block Dangerous File Downloads', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'DownloadRestrictions', 'DWord', '2', 'eq'),
  @('EDGE-010', 'Block Dangerous File Downloads', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'SafeBrowsingProtectionLevel', 'DWord', '2', 'eq'),
  @('EDGE-010', 'Block Dangerous File Downloads', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'ExternalProtocolDialogShowAlwaysOpenCheckbox', 'DWord', '0', 'eq'),
  @('EDGE-010', 'Block Dangerous File Downloads', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'AutoOpenAllowedForURLs', 'String', '[]', 'eq'),
  @('EDGE-010', 'Block Dangerous File Downloads', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'AutoOpenFileTypes', 'String', '[]', 'eq'),
  @('EDGE-012', 'Enable Enhanced Phishing Protection (Windows Defender Integration)', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WTDS\Components', 'NotifyMalicious', 'DWord', '1', 'eq'),
  @('EDGE-012', 'Enable Enhanced Phishing Protection (Windows Defender Integration)', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WTDS\Components', 'NotifyPasswordReuse', 'DWord', '1', 'eq'),
  @('EDGE-012', 'Enable Enhanced Phishing Protection (Windows Defender Integration)', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WTDS\Components', 'NotifyUnsafeApp', 'DWord', '1', 'eq'),
  @('EDGE-012', 'Enable Enhanced Phishing Protection (Windows Defender Integration)', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WTDS\Components', 'ServiceEnabled', 'DWord', '1', 'eq'),
  @('NET-002', 'Disable NetBIOS over TCP/IP', 'High', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Services\NetBT\Parameters\Interfaces\Tcpip_{GUID}', 'NetbiosOptions', 'DWord', '2', 'eq'),
  @('NET-003', 'Disable LLMNR (Link-Local Multicast Name Resolution)', 'High', 'Registry', 'HKLM:\Software\Policies\Microsoft\Windows NT\DNSClient', 'EnableMulticast', 'DWord', '0', 'eq'),
  @('OFFICE-001', 'Disable VBA Macros by Default in Office Applications', 'High', 'Registry', 'HKCU:\SOFTWARE\Policies\Microsoft\Office\16.0\word\security', 'VBAWarnings', 'DWord', '2', 'eq'),
  @('OFFICE-001', 'Disable VBA Macros by Default in Office Applications', 'High', 'Registry', 'HKCU:\SOFTWARE\Policies\Microsoft\Office\16.0\word\security', 'Level', 'DWord', '4', 'eq'),
  @('OFFICE-004', 'Enforce Protected View for All Office Files', 'High', 'Registry', 'HKCU:\SOFTWARE\Policies\Microsoft\Office\16.0\word\security\protectedview', 'DisableInternetFilesInPV', 'DWord', '0', 'eq'),
  @('OFFICE-004', 'Enforce Protected View for All Office Files', 'High', 'Registry', 'HKCU:\SOFTWARE\Policies\Microsoft\Office\16.0\word\security\protectedview', 'DisableUnsafeLocationsInPV', 'DWord', '0', 'eq'),
  @('OFFICE-004', 'Enforce Protected View for All Office Files', 'High', 'Registry', 'HKCU:\SOFTWARE\Policies\Microsoft\Office\16.0\word\security\protectedview', 'DisableAttachmentsInPV', 'DWord', '0', 'eq'),
  @('OFFICE-005', 'Block OLE Object Execution in Office Documents', 'High', 'Registry', 'HKCU:\SOFTWARE\Microsoft\Office\16.0\excel\security', 'PackagerActivation', 'DWord', '0', 'eq'),
  @('PRINT-004', 'Disable Print Driver Installation by Non-Admins', 'High', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\Print\Providers\LanMan Print Services\Servers', 'AddPrinterDrivers', 'DWord', '1', 'eq'),
  @('PS-001', 'Enable PowerShell Module Logging', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell\ModuleLogging', 'EnableModuleLogging', 'DWord', '1', 'eq'),
  @('PS-004', 'Disable Windows Script Host (Block .vbs, .js, .wsf Scripts)', 'High', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows Script Host\Settings', 'Enabled', 'DWord', '0', 'eq'),
  @('RDP-001', 'Enforce High Encryption Level for Remote Desktop Sessions', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows NT\Terminal Services', 'MinEncryptionLevel', 'DWord', '3', 'eq'),
  @('RDP-002', 'Require TLS Security Layer for Remote Desktop Connections', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows NT\Terminal Services', 'SecurityLayer', 'DWord', '2', 'eq'),
  @('RDP-005', 'Disable Unencrypted Traffic on WinRM Service', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WinRM\Service', 'AllowUnencryptedTraffic', 'DWord', '0', 'eq'),
  @('RDP-006', 'Disable Basic Authentication on WinRM Service', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WinRM\Service', 'AllowBasic', 'DWord', '0', 'eq'),
  @('SMB-001', 'Require SMB Encryption on All Connections', 'High', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Services\LanmanWorkstation\Parameters', 'RequireSecuritySignature', 'DWord', '1', 'eq'),
  @('TLS-001', 'Disable Legacy TLS 1.0 Server Protocol (SCHANNEL)', 'High', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\SecurityProviders\SCHANNEL\Protocols\TLS 1.0\Server', 'Enabled', 'DWord', '0', 'eq'),
  @('TLS-001', 'Disable Legacy TLS 1.0 Server Protocol (SCHANNEL)', 'High', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\SecurityProviders\SCHANNEL\Protocols\TLS 1.0\Server', 'DisabledByDefault', 'DWord', '1', 'eq'),
  @('TLS-003', 'Disable Weak RC4 128/128 Cipher in SCHANNEL', 'High', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\SecurityProviders\SCHANNEL\Ciphers\RC4 128/128', 'Enabled', 'DWord', '0', 'eq'),
  @('USB-003', 'Deny Execute Access on Removable Disks', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\RemovableStorageDevices\{53f5630d-b6bf-11d0-94f2-00a0c91efb8b}', 'Deny_Execute', 'DWord', '1', 'eq'),
  @('WDA-004', 'Harden Defender Exclusions (Anti-Exclusion Policy)', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Exclusions', 'DisableLocalAdminMerge', 'DWord', '1', 'eq'),
  @('WDA-007', 'Enable Controlled Folder Access (Anti-Ransomware)', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\Controlled Folder Access', '1', 'String', 'C:\Finance\', 'eq'),
  @('WDA-007', 'Enable Controlled Folder Access (Anti-Ransomware)', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\Controlled Folder Access', '2', 'String', 'C:\HR\', 'eq'),
  @('WDA-007', 'Enable Controlled Folder Access (Anti-Ransomware)', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\Controlled Folder Access', '3', 'String', 'C:\Confidential\', 'eq'),
  @('WDA-008', 'Configure Attack Surface Reduction (ASR) Rules — Full Set', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\ASR\Rules', '3b576869-a4ec-4529-8536-b80a7769e899', 'DWord', '1', 'eq'),
  @('WDA-008', 'Configure Attack Surface Reduction (ASR) Rules — Full Set', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\ASR\Rules', '75668c1f-73b5-4cf0-bb93-3ecf5cb7cc84', 'DWord', '1', 'eq'),
  @('WDA-008', 'Configure Attack Surface Reduction (ASR) Rules — Full Set', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\ASR\Rules', '92e97fa1-2edf-4476-bdd6-9dd0b4dddc7b', 'DWord', '1', 'eq'),
  @('WDA-008', 'Configure Attack Surface Reduction (ASR) Rules — Full Set', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\ASR\Rules', '5beb7efe-fd9a-4556-801d-275e5ffc04cc', 'DWord', '1', 'eq'),
  @('WDA-008', 'Configure Attack Surface Reduction (ASR) Rules — Full Set', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\ASR\Rules', 'd3e037e1-3eb8-44c8-a917-57927947596d', 'DWord', '1', 'eq'),
  @('WDA-012', 'Enable IOAV & Download Scanning', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Real-Time Protection', 'DisableArchiveScanning', 'DWord', '0', 'eq'),
  @('WDA-012', 'Enable IOAV & Download Scanning', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Real-Time Protection', 'DisableEmailScanning', 'DWord', '0', 'eq'),
  @('WDA-012', 'Enable IOAV & Download Scanning', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Real-Time Protection', 'DisableHeuristics', 'DWord', '0', 'eq'),
  @('WDA-012', 'Enable IOAV & Download Scanning', 'High', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Real-Time Protection', 'DisablePackedExeScanning', 'DWord', '0', 'eq'),
  @('WIN-NET-001', 'Disable Web Proxy Auto-Discovery (WPAD)', 'High', 'Registry', 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings\Wpad', 'WpadOverride', 'DWord', '1', 'eq'),
  @('WIN-NET-001', 'Disable Web Proxy Auto-Discovery (WPAD)', 'High', 'Registry', 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings\Wpad', 'Start', 'DWord', '4', 'eq'),
  @('WIN-SECURITY-015', 'Restrict Anonymous Enumeration of SAM Accounts and Shares', 'High', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\Lsa', 'RestrictAnonymous', 'DWord', '1', 'eq'),
  @('WIN-SECURITY-018', 'Disable Remote Registry Service', 'High', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Services\RemoteRegistry', 'Start', 'DWord', '4', 'eq'),
  @('AL-001', 'Enable AppLocker Application Identity Service', 'Medium', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Services\AppIDSvc', 'Start', 'DWord', '2', 'eq'),
  @('ASR-002', 'Block Adobe Reader from Creating Child Processes', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\ASR\Rules', '7674ba52-37eb-4a4f-a9a1-f0f9a1619a2c', 'DWord', '1', 'eq'),
  @('AUDIT-001', 'Enable Advanced Audit Policy (Replace Legacy)', 'Medium', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\Lsa', 'SCENoApplyLegacyAuditPolicy', 'DWord', '1', 'eq'),
  @('BL-004', 'BitLocker for Fixed Data Drives', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\FVE', 'FDVRequireActiveDirectoryBackup', 'DWord', '1', 'eq'),
  @('DEF-002', 'Enable Cloud-Delivered Protection', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Spynet', 'SpynetReporting', 'DWord', '2', 'eq'),
  @('DEF-002', 'Enable Cloud-Delivered Protection', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Spynet', 'SubmitSamplesConsent', 'DWord', '1', 'eq'),
  @('DEF-010', 'Enable PUA (Potentially Unwanted Application) Protection', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender', 'PUAProtection', 'DWord', '1', 'eq'),
  @('EDGE-002', 'Block Edge Built-in Password Manager', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'PasswordManagerEnabled', 'DWord', '0', 'eq'),
  @('EDGE-006', 'Force HTTPS & Block Insecure Protocols', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'AutomaticHttpsDefault', 'DWord', '2', 'eq'),
  @('EDGE-006', 'Force HTTPS & Block Insecure Protocols', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'SSLVersionMin', 'String', 'tls1.2', 'eq'),
  @('EDGE-006', 'Force HTTPS & Block Insecure Protocols', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'SSLErrorOverrideAllowed', 'DWord', '0', 'eq'),
  @('EDGE-006', 'Force HTTPS & Block Insecure Protocols', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'SSLErrorOverrideAllowedForOrigins', 'String', '[]', 'eq'),
  @('EDGE-006', 'Force HTTPS & Block Insecure Protocols', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'InsecureContentAllowedForUrls', 'String', '[]', 'eq'),
  @('EDGE-007', 'Enable Site Isolation (Per-Site Process Model)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'SitePerProcess', 'DWord', '1', 'eq'),
  @('EDGE-007', 'Enable Site Isolation (Per-Site Process Model)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'IsolateOrigins', 'String', 'https://accounts.google.com,https://login.microsoftonline.com,https://login.live.com', 'eq'),
  @('EDGE-007', 'Enable Site Isolation (Per-Site Process Model)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'RendererCodeIntegrityEnabled', 'DWord', '1', 'eq'),
  @('EDGE-011', 'Disable Personal Profile & Guest Mode', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'BrowserSignin', 'DWord', '0', 'eq'),
  @('EDGE-011', 'Disable Personal Profile & Guest Mode', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'NonRemovableProfileEnabled', 'DWord', '0', 'eq'),
  @('EDGE-011', 'Disable Personal Profile & Guest Mode', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'GuestModeEnabled', 'DWord', '0', 'eq'),
  @('EDGE-011', 'Disable Personal Profile & Guest Mode', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'BrowserAddProfileEnabled', 'DWord', '0', 'eq'),
  @('EDGE-011', 'Disable Personal Profile & Guest Mode', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'HideFirstRunExperience', 'DWord', '1', 'eq'),
  @('EDGE-011', 'Disable Personal Profile & Guest Mode', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'ImportBrowserDataOnStartup', 'DWord', '0', 'eq'),
  @('EDGE-013', 'Enterprise Site List & Legacy IE Mode Control', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'InternetExplorerIntegrationLevel', 'DWord', '0', 'eq'),
  @('EDGE-013', 'Enterprise Site List & Legacy IE Mode Control', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'InternetExplorerIntegrationSiteList', 'String', 'http://sitelist.domain.local/sites.xml', 'eq'),
  @('EDGE-013', 'Enterprise Site List & Legacy IE Mode Control', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'SendIntranetToInternetExplorer', 'DWord', '0', 'eq'),
  @('EDGE-013', 'Enterprise Site List & Legacy IE Mode Control', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'ShowReloadInIeModeButton', 'DWord', '0', 'eq'),
  @('EDGE-013', 'Enterprise Site List & Legacy IE Mode Control', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'InternetExplorerIntegrationTestingAllowed', 'DWord', '0', 'eq'),
  @('FW-001', 'Windows Firewall: Enable All Profiles & Fail-Secure', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\WindowsFirewall\DomainProfile', 'EnableFirewall', 'DWord', '1', 'eq'),
  @('FW-001', 'Windows Firewall: Enable All Profiles & Fail-Secure', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\WindowsFirewall\DomainProfile', 'DefaultOutboundAction', 'DWord', '0', 'eq'),
  @('FW-001', 'Windows Firewall: Enable All Profiles & Fail-Secure', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\WindowsFirewall\DomainProfile', 'DefaultInboundAction', 'DWord', '1', 'eq'),
  @('FW-002', 'Firewall Logging (All Profiles)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\WindowsFirewall\DomainProfile\Logging', 'LogDroppedPackets', 'DWord', '1', 'eq'),
  @('FW-002', 'Firewall Logging (All Profiles)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\WindowsFirewall\DomainProfile\Logging', 'LogSuccessfulConnections', 'DWord', '1', 'eq'),
  @('FW-002', 'Firewall Logging (All Profiles)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\WindowsFirewall\DomainProfile\Logging', 'LogFilePath', 'String', '%systemroot%\system32\logfiles\firewall\pfirewall.log', 'eq'),
  @('FW-003', 'Firewall Stealth Mode & Unicast Response', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\WindowsFirewall\DomainProfile', 'DisableUnicastResponsesToMulticastBroadcast', 'DWord', '1', 'eq'),
  @('FW-012', 'GPO-Based Firewall Rule Deployment & Merge Policy', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\WindowsFirewall\DomainProfile', 'AllowLocalPolicyMerge', 'DWord', '0', 'eq'),
  @('FW-012', 'GPO-Based Firewall Rule Deployment & Merge Policy', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\WindowsFirewall\DomainProfile', 'AllowLocalIPsecPolicyMerge', 'DWord', '0', 'eq'),
  @('LSO-001', 'UAC: Admin Approval Mode & Elevation Behavior', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System', 'EnableInstallerDetection', 'DWord', '1', 'eq'),
  @('OFFICE-003', 'Restrict Macro Execution to Trusted Locations Only', 'Medium', 'Registry', 'HKCU:\SOFTWARE\Policies\Microsoft\Office\16.0\word\security\trusted locations\location1', 'Path', 'String', '\\fileserver\trusted-macros', 'eq'),
  @('OFFICE-003', 'Restrict Macro Execution to Trusted Locations Only', 'Medium', 'Registry', 'HKCU:\SOFTWARE\Policies\Microsoft\Office\16.0\word\security\trusted locations\location1', 'AllowSubFolders', 'DWord', '1', 'eq'),
  @('OFFICE-003', 'Restrict Macro Execution to Trusted Locations Only', 'Medium', 'Registry', 'HKCU:\SOFTWARE\Policies\Microsoft\Office\16.0\word\security\trusted locations\location1', 'AllNetworkLocations', 'DWord', '1', 'eq'),
  @('PRINT-005', 'Enable Print Spooler Sandbox (Isolation Mode)', 'Medium', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\Print', 'SpoolerSeparation', 'DWord', '1', 'eq'),
  @('PRINT-007', 'Disable Web-Based Printing (Internet Printing)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows NT\Printers', 'DisableWebPrinting', 'DWord', '1', 'eq'),
  @('PS-002', 'Enable PowerShell Transcription Logging', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell\Transcription', 'EnableTranscripting', 'DWord', '1', 'eq'),
  @('PS-003', 'Enforce PowerShell Script Execution Policy (RemoteSigned)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell', 'EnableScripts', 'DWord', '1', 'eq'),
  @('PS-003', 'Enforce PowerShell Script Execution Policy (RemoteSigned)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\PowerShell', 'ExecutionPolicy', 'String', 'RemoteSigned', 'eq'),
  @('RDP-003', 'Block Password Saving in Remote Desktop Client', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows NT\Terminal Services', 'DisablePasswordSaving', 'DWord', '1', 'eq'),
  @('RDP-004', 'Disable Client Drive Redirection in Remote Desktop Sessions', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows NT\Terminal Services', 'fDisableCdm', 'DWord', '1', 'eq'),
  @('SMB-002', 'Disable SMB Compression', 'Medium', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Services\LanmanWorkstation\Parameters', 'DisableCompression', 'DWord', '1', 'eq'),
  @('SMB-005', 'Set Maximum SMB Dialect to SMB 3.1.1', 'Medium', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Services\LanmanWorkstation\Parameters', 'MaxSmb2Dialect', 'DWord', '785', 'eq'),
  @('TLS-002', 'Disable Legacy TLS 1.1 Server Protocol (SCHANNEL)', 'Medium', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\SecurityProviders\SCHANNEL\Protocols\TLS 1.1\Server', 'Enabled', 'DWord', '0', 'eq'),
  @('TLS-002', 'Disable Legacy TLS 1.1 Server Protocol (SCHANNEL)', 'Medium', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\SecurityProviders\SCHANNEL\Protocols\TLS 1.1\Server', 'DisabledByDefault', 'DWord', '1', 'eq'),
  @('TLS-004', 'Enforce Strong TLS 1.2+ Cryptography in .NET Framework', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Microsoft\.NETFramework\v4.0.30319', 'SchUseStrongCrypto', 'DWord', '1', 'eq'),
  @('TLS-004', 'Enforce Strong TLS 1.2+ Cryptography in .NET Framework', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Microsoft\.NETFramework\v4.0.30319', 'SystemDefaultTlsVersions', 'DWord', '1', 'eq'),
  @('URA-011', 'Restrict Anonymous SID/Name Translation & Share Access', 'Medium', 'Registry', 'HKLM:\SYSTEM\CurrentControlSet\Control\Lsa', 'EveryoneIncludesAnonymous', 'DWord', '0', 'eq'),
  @('USB-001', 'Disable AutoPlay on All Drives', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\Explorer', 'NoDriveTypeAutoRun', 'DWord', '255', 'eq'),
  @('USB-002', 'Set Default Behavior for AutoRun to Do Not Execute', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\Explorer', 'NoAutorun', 'DWord', '1', 'eq'),
  @('USB-004', 'Block External DMA Devices (Kernel DMA Protection Policy)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\Kernel DMA Protection', 'DeviceEnumerationPolicy', 'DWord', '0', 'eq'),
  @('WDA-002', 'Enable Cloud-Delivered Protection (MAPS)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Spynet', 'MpCloudBlockLevel', 'DWord', '2', 'eq'),
  @('WDA-002', 'Enable Cloud-Delivered Protection (MAPS)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Spynet', 'MpBafsExtendedTimeout', 'DWord', '50', 'eq'),
  @('WDA-002', 'Enable Cloud-Delivered Protection (MAPS)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Spynet', 'DisableBlockAtFirstSeen', 'DWord', '0', 'eq'),
  @('WDA-011', 'Configure Signature Update Frequency', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Signature Updates', 'SignatureUpdateInterval', 'DWord', '4', 'eq'),
  @('WDA-011', 'Configure Signature Update Frequency', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Signature Updates', 'SignatureUpdateCatchupInterval', 'DWord', '1', 'eq'),
  @('WDA-011', 'Configure Signature Update Frequency', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Signature Updates', 'ForceUpdateFromMU', 'DWord', '1', 'eq'),
  @('WDA-011', 'Configure Signature Update Frequency', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Signature Updates', 'FallbackOrder', 'String', 'MicrosoftUpdateServer|MMPC', 'eq'),
  @('WDA-011', 'Configure Signature Update Frequency', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Signature Updates', 'DisableScheduledSignatureUpdateOnBattery', 'DWord', '0', 'eq'),
  @('WDA-011', 'Configure Signature Update Frequency', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Signature Updates', 'RealtimeSignatureDelivery', 'DWord', '1', 'eq'),
  @('WIN-SECURITY-016', 'UAC Admin Approval Mode', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System', 'EnableLUA', 'DWord', '1', 'eq'),
  @('WIN-SECURITY-016', 'UAC Admin Approval Mode', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System', 'ConsentPromptBehaviorAdmin', 'DWord', '1', 'eq'),
  @('WIN-SECURITY-016', 'UAC Admin Approval Mode', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System', 'ConsentPromptBehaviorUser', 'DWord', '3', 'eq'),
  @('WIN-SECURITY-016', 'UAC Admin Approval Mode', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System', 'PromptOnSecureDesktop', 'DWord', '1', 'eq'),
  @('WIN-SECURITY-019', 'Protect Event Logs (Size + Retention + Permissions)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\EventLog\Application', 'MaxSize', 'DWord', '32768', 'eq'),
  @('WIN-SECURITY-019', 'Protect Event Logs (Size + Retention + Permissions)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\EventLog\Application', 'Retention', 'DWord', '0', 'eq'),
  @('WU-001', 'Configure Automatic Updates (No Auto-Install Without Approval)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU', 'NoAutoUpdate', 'DWord', '0', 'eq'),
  @('WU-001', 'Configure Automatic Updates (No Auto-Install Without Approval)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU', 'AUOptions', 'DWord', '4', 'eq'),
  @('WU-001', 'Configure Automatic Updates (No Auto-Install Without Approval)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU', 'ScheduledInstallDay', 'DWord', '0', 'eq'),
  @('WU-001', 'Configure Automatic Updates (No Auto-Install Without Approval)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU', 'ScheduledInstallTime', 'DWord', '3', 'eq'),
  @('WU-001', 'Configure Automatic Updates (No Auto-Install Without Approval)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU', 'NoAutoRebootWithLoggedOnUsers', 'DWord', '1', 'eq'),
  @('WU-002', 'Configure WSUS Server (Centralized Update Management)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'WUServer', 'String', 'http://wsus-server.domain.local:8530', 'eq'),
  @('WU-002', 'Configure WSUS Server (Centralized Update Management)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'WUStatusServer', 'String', 'http://wsus-server.domain.local:8530', 'eq'),
  @('WU-002', 'Configure WSUS Server (Centralized Update Management)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'DisableWindowsUpdateAccess', 'DWord', '0', 'eq'),
  @('WU-002', 'Configure WSUS Server (Centralized Update Management)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'UseWUServer', 'DWord', '1', 'eq'),
  @('WU-004', 'Defer Quality Updates (Security Patch Staging)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'DeferQualityUpdatesPeriodInDays', 'DWord', '7', 'eq'),
  @('WU-009', 'Configure Update Deadlines (Force Install + Restart)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'ConfigureDeadlineForQualityUpdates', 'DWord', '7', 'eq'),
  @('WU-009', 'Configure Update Deadlines (Force Install + Restart)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'ConfigureDeadlineForFeatureUpdates', 'DWord', '14', 'eq'),
  @('WU-009', 'Configure Update Deadlines (Force Install + Restart)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'ConfigureDeadlineGracePeriod', 'DWord', '2', 'eq'),
  @('WU-009', 'Configure Update Deadlines (Force Install + Restart)', 'Medium', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'ConfigureDeadlineNoAutoReboot', 'DWord', '1', 'eq'),
  @('DEF-009', 'Configure Scheduled Scan Settings', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Scan', 'ScheduleDay', 'DWord', '0', 'eq'),
  @('DEF-009', 'Configure Scheduled Scan Settings', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Scan', 'ScheduleTime', 'DWord', '120', 'eq'),
  @('DEF-009', 'Configure Scheduled Scan Settings', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Scan', 'ScanParameters', 'DWord', '1', 'eq'),
  @('EDGE-001', 'Disable InPrivate Browsing', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'InPrivateModeAvailability', 'DWord', '1', 'eq'),
  @('EDGE-001', 'Disable InPrivate Browsing', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', '(0', 'String', 'available, 1 = disabled, 2 = forced)', 'eq'),
  @('EDGE-004', 'Disable AutoFill for Credit Cards in Edge', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'AutofillCreditCardEnabled', 'DWord', '0', 'eq'),
  @('EDGE-005', 'Force Safe Search in Microsoft Edge', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'ForceBingSafeSearch', 'DWord', '1', 'eq'),
  @('EDGE-005', 'Force Safe Search in Microsoft Edge', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'ForceGoogleSafeSearch', 'DWord', '1', 'eq'),
  @('EDGE-008', 'Disable Edge AI Features (Copilot / Bing AI) in Enterprise', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'HubsSidebarEnabled', 'DWord', '0', 'eq'),
  @('EDGE-008', 'Disable Edge AI Features (Copilot / Bing AI) in Enterprise', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'EdgeOpenInSidebarEnabled', 'DWord', '0', 'eq'),
  @('EDGE-008', 'Disable Edge AI Features (Copilot / Bing AI) in Enterprise', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'CopilotCDPPageContext', 'DWord', '0', 'eq'),
  @('EDGE-008', 'Disable Edge AI Features (Copilot / Bing AI) in Enterprise', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'CopilotPageContext', 'DWord', '0', 'eq'),
  @('EDGE-008', 'Disable Edge AI Features (Copilot / Bing AI) in Enterprise', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'DiscoverPageContextEnabled', 'DWord', '0', 'eq'),
  @('EDGE-008', 'Disable Edge AI Features (Copilot / Bing AI) in Enterprise', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'SearchSuggestEnabled', 'DWord', '0', 'eq'),
  @('EDGE-009', 'Configure Enterprise New Tab Page & Homepage Lock', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'HomepageLocation', 'String', 'https://intranet.company.com', 'eq'),
  @('EDGE-009', 'Configure Enterprise New Tab Page & Homepage Lock', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'HomepageIsNewTabPage', 'DWord', '0', 'eq'),
  @('EDGE-009', 'Configure Enterprise New Tab Page & Homepage Lock', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'NewTabPageLocation', 'String', 'https://intranet.company.com', 'eq'),
  @('EDGE-009', 'Configure Enterprise New Tab Page & Homepage Lock', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'NewTabPageContentEnabled', 'DWord', '0', 'eq'),
  @('EDGE-009', 'Configure Enterprise New Tab Page & Homepage Lock', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'NewTabPageBingChatEnabled', 'DWord', '0', 'eq'),
  @('EDGE-009', 'Configure Enterprise New Tab Page & Homepage Lock', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Edge', 'NewTabPageSearchBoxEnabled', 'DWord', '0', 'eq'),
  @('LSO-006', 'Interactive Logon: Warnings, Last Username & CTRL+ALT+DEL', 'Low', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System', 'LegalNoticeCaption', 'String', 'Authorized Use Only', 'eq'),
  @('LSO-006', 'Interactive Logon: Warnings, Last Username & CTRL+ALT+DEL', 'Low', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System', 'LegalNoticeText', 'String', 'This system is for authorized use only. Unauthorized access is prohibited and may be subject to prosecution.', 'eq'),
  @('LSO-006', 'Interactive Logon: Warnings, Last Username & CTRL+ALT+DEL', 'Low', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System', 'DontDisplayLastUserName', 'DWord', '1', 'eq'),
  @('PRINT-008', 'Audit Printer Driver Events (Event ID 307, 808, 316)', 'Low', 'Registry', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WINEVT\Channels\Microsoft-Windows-PrintService/Operational', 'Enabled', 'DWord', '1', 'eq'),
  @('WDA-009', 'Configure Defender Scan Schedule & Types', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Scan', 'DisableCatchupFullScan', 'DWord', '0', 'eq'),
  @('WDA-009', 'Configure Defender Scan Schedule & Types', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Scan', 'AvgCPULoadFactor', 'DWord', '50', 'eq'),
  @('WDA-009', 'Configure Defender Scan Schedule & Types', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Scan', 'DisableRemovableDriveScanning', 'DWord', '0', 'eq'),
  @('WIN-PRIVACY-001', 'Disable Windows Telemetry', 'Low', 'Registry', 'HKLM:\Software\Policies\Microsoft\Windows\DataCollection', 'AllowTelemetry', 'DWord', '0', 'eq'),
  @('WIN-PRIVACY-002', 'Disable Cortana', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\Windows Search', 'AllowCortana', 'DWord', '0', 'eq'),
  @('WIN-PRIVACY-003', 'Disable OneDrive Automatic Sync', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\OneDrive', 'DisableFileSyncNGSC', 'DWord', '1', 'eq'),
  @('WU-003', 'Defer Feature Updates (Prevent Premature OS Upgrades)', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'TargetReleaseVersion', 'DWord', '1', 'eq'),
  @('WU-003', 'Defer Feature Updates (Prevent Premature OS Upgrades)', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'TargetReleaseVersionInfo', 'String', '23H2', 'eq'),
  @('WU-003', 'Defer Feature Updates (Prevent Premature OS Upgrades)', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'ProductVersion', 'String', 'Windows 11', 'eq'),
  @('WU-003', 'Defer Feature Updates (Prevent Premature OS Upgrades)', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'DeferFeatureUpdatesPeriodInDays', 'DWord', '30', 'eq'),
  @('WU-005', 'Configure Active Hours (Prevent Reboots During Work Hours)', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'SetActiveHours', 'DWord', '1', 'eq'),
  @('WU-005', 'Configure Active Hours (Prevent Reboots During Work Hours)', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'ActiveHoursStart', 'DWord', '8', 'eq'),
  @('WU-005', 'Configure Active Hours (Prevent Reboots During Work Hours)', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'ActiveHoursEnd', 'DWord', '18', 'eq'),
  @('WU-005', 'Configure Active Hours (Prevent Reboots During Work Hours)', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'ActiveHoursMaxRange', 'DWord', '18', 'eq'),
  @('WU-006', 'Disable Driver Updates via Windows Update', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'ExcludeWUDriversInQualityUpdate', 'DWord', '1', 'eq'),
  @('WU-007', 'Configure Delivery Optimization (Bandwidth Control)', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DeliveryOptimization', 'DODownloadMode', 'DWord', '1', 'eq'),
  @('WU-007', 'Configure Delivery Optimization (Bandwidth Control)', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DeliveryOptimization', 'DOMaxDownloadBandwidth', 'DWord', '0', 'eq'),
  @('WU-007', 'Configure Delivery Optimization (Bandwidth Control)', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DeliveryOptimization', 'DOPercentageMaxDownloadBandwidth', 'DWord', '50', 'eq'),
  @('WU-007', 'Configure Delivery Optimization (Bandwidth Control)', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DeliveryOptimization', 'DOMaxUploadBandwidth', 'DWord', '5120', 'eq'),
  @('WU-007', 'Configure Delivery Optimization (Bandwidth Control)', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DeliveryOptimization', 'DOGroupId', 'String', '{your-org-guid}', 'eq'),
  @('WU-007', 'Configure Delivery Optimization (Bandwidth Control)', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DeliveryOptimization', 'DOSetHoursToLimitBackground', 'DWord', '1', 'eq'),
  @('WU-008', 'Disable Update Notifications to End Users', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'SetUpdateNotificationLevel', 'DWord', '2', 'eq'),
  @('WU-008', 'Disable Update Notifications to End Users', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'NoWindowsUpdate', 'DWord', '0', 'eq'),
  @('WU-011', 'Disable Windows Update Access on Metered Connections', 'Low', 'Registry', 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate', 'AllowAutoWindowsUpdateDownloadOverMeteredNetwork', 'DWord', '0', 'eq'),
  @('ACC-001', 'Password History Policy', 'Medium', 'Secedit', 'Secedit\[System Access]', 'PasswordHistorySize', 'DWord', '24', 'ge'),
  @('ACC-002', 'Maximum Password Age', 'Low', 'Secedit', 'Secedit\[System Access]', 'MaximumPasswordAge', 'DWord', '365', 'le_pos'),
  @('ACC-003', 'Minimum Password Age', 'Low', 'Secedit', 'Secedit\[System Access]', 'MinimumPasswordAge', 'DWord', '1', 'ge'),
  @('ACC-004', 'Minimum Password Length', 'High', 'Secedit', 'Secedit\[System Access]', 'MinimumPasswordLength', 'DWord', '14', 'ge'),
  @('ACC-004', 'Minimum Password Length', 'High', 'Secedit', 'Secedit\[System Access]', 'RelaxMinimumPasswordLengthLimits', 'DWord', '1', 'eq'),
  @('ACC-005', 'Password Complexity Requirements', 'Medium', 'Secedit', 'Secedit\[System Access]', 'PasswordComplexity', 'DWord', '1', 'eq'),
  @('ACC-005', 'Password Complexity Requirements', 'Medium', 'Secedit', 'Secedit\[System Access]', 'ClearTextPassword', 'DWord', '0', 'eq'),
  @('ACC-006', 'Account Lockout Threshold', 'High', 'Secedit', 'Secedit\[System Access]', 'LockoutBadCount', 'DWord', '5', 'le_pos'),
  @('ACC-007', 'Account Lockout Duration & Reset Counter', 'Medium', 'Secedit', 'Secedit\[System Access]', 'LockoutDuration', 'DWord', '15', 'ge'),
  @('ACC-007', 'Account Lockout Duration & Reset Counter', 'Medium', 'Secedit', 'Secedit\[System Access]', 'ResetLockoutCount', 'DWord', '15', 'ge'),
  @('ACC-011', 'Privileged Account Hardening (Admin Account Controls)', 'High', 'Secedit', 'Secedit\[System Access]', 'EnableAdminAccount', 'DWord', '0', 'eq'),
  @('ACC-011', 'Privileged Account Hardening (Admin Account Controls)', 'High', 'Secedit', 'Secedit\[System Access]', 'EnableGuestAccount', 'DWord', '0', 'eq')
)

$results = foreach ($c in $checks) {
  $id, $name, $risk, $src, $path, $val, $type, $expected, $op = $c
  $actual = $null
  $status = 'NotConfigured'

  if ($src -eq 'Secedit') {
    if (-not $isAdmin) {
      $status = 'RequiresAdmin'
    } else {
      $k = $val.ToLowerInvariant()
      if ($seceditMap.ContainsKey($k)) {
        $actual = $seceditMap[$k]
        $actNum = 0; $expNum = 0
        $isNum = [int]::TryParse("$actual", [ref]$actNum) -and [int]::TryParse("$expected", [ref]$expNum)
        if ($op -eq 'ge' -and $isNum) {
          $status = if ($actNum -ge $expNum) { 'Compliant' } else { 'NonCompliant' }
        } elseif ($op -eq 'le_pos' -and $isNum) {
          $status = if ($actNum -gt 0 -and $actNum -le $expNum) { 'Compliant' } else { 'NonCompliant' }
        } elseif ("$actual" -eq "$expected") {
          $status = 'Compliant'
        } else {
          $status = 'NonCompliant'
        }
      }
    }
  } else {
    try { $actual = (Get-ItemProperty -Path $path -Name $val -ErrorAction Stop).$val } catch { $actual = $null }
    if ($null -eq $actual) { $status = 'NotConfigured' }
    elseif ("$actual" -eq "$expected") { $status = 'Compliant' }
    else { $status = 'NonCompliant' }
  }

  $expLabel = if ($op -eq 'ge') { ">=$expected" } elseif ($op -eq 'le_pos') { "1..$expected" } else { "$expected" }
  [pscustomobject]@{
    PolicyId = $id; Policy = $name; Risk = $risk; Status = $status
    Key = $path; Value = $val; Expected = $expLabel; Actual = $(if ($null -eq $actual) { '' } else { "$actual" })
  }
}

$total = @($results).Count
$ok = @($results | Where-Object Status -eq 'Compliant').Count
$bad = @($results | Where-Object Status -eq 'NonCompliant').Count
$nc = @($results | Where-Object Status -eq 'NotConfigured').Count
$reqAdmin = @($results | Where-Object Status -eq 'RequiresAdmin').Count
$evaluated = $total - $reqAdmin
$score = if ($evaluated -gt 0) { [math]::Round(100 * $ok / $evaluated) } else { 0 }

Write-Host ''
Write-Host "PolicyForge Audit v1.3.0 - $env:COMPUTERNAME ($((Get-CimInstance Win32_OperatingSystem).Caption))" -ForegroundColor Cyan
Write-Host ("Checks: {0}  Compliant: {1}  Non-compliant: {2}  Not configured: {3}  Score: {4}%" -f $total, $ok, $bad, $nc, $score)
if ($reqAdmin -gt 0) {
  Write-Host ("Note: {0} secedit Account Policy checks skipped (run PowerShell as Administrator to evaluate them)." -f $reqAdmin) -ForegroundColor DarkYellow
}
Write-Host ''
Write-Host 'Top gaps (Critical/High, not compliant):' -ForegroundColor Yellow
$results | Where-Object { $_.Status -in 'NonCompliant', 'NotConfigured' -and $_.Risk -in 'Critical', 'High' } |
  Sort-Object @{e={ if ($_.Risk -eq 'Critical') { 0 } else { 1 } }}, PolicyId |
  Select-Object -First 15 PolicyId, Risk, Status, Policy | Format-Table -AutoSize

$stamp = Get-Date -Format 'yyyyMMdd-HHmm'
$csv = Join-Path $OutDir "PolicyForge-Audit-$stamp.csv"
$html = Join-Path $OutDir "PolicyForge-Audit-$stamp.html"
$results | Export-Csv -Path $csv -NoTypeInformation -Encoding UTF8

$style = '<style>body{font-family:Segoe UI,sans-serif;margin:24px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:4px 8px;font-size:13px}th{background:#0078d4;color:#fff}</style>'
$pre = "<h1>PolicyForge Audit v1.3.0</h1><p>$env:COMPUTERNAME - $(Get-Date) - Score <b>$score%</b> ($ok compliant / $bad non-compliant / $nc not configured of $evaluated evaluated)</p><p>Strictly read-only report. Upload the CSV to https://ossama-hashim.cv/tools/policyforge/compare/ for a 1-page PDF executive summary.</p>"
$results | Sort-Object Status, Risk | ConvertTo-Html -Head $style -PreContent $pre | Out-File $html -Encoding UTF8

Write-Host "CSV : $csv"
Write-Host "HTML: $html"
if (-not $NoOpen) { try { Start-Process $html } catch {} }
