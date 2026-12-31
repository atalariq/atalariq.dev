{ config, lib, pkgs, ... }:
let
  cfg = config.services.atalariq-cms;
in
{
  options.services.atalariq-cms = {
    enable = lib.mkEnableOption "atalariq.dev PocketBase CMS";
    package = lib.mkOption {
      type = lib.types.package;
      description = "Compiled atalariq-cms binary package.";
    };
    listenAddress = lib.mkOption {
      type = lib.types.str;
      default = "127.0.0.1:8090";
    };
    dataDir = lib.mkOption {
      type = lib.types.path;
      default = "/var/lib/atalariq-cms";
    };
    environmentFile = lib.mkOption {
      type = lib.types.nullOr lib.types.path;
      default = null;
      description = "Secret env file providing Litestream R2 credentials (LITESTREAM_ACCESS_KEY_ID, LITESTREAM_SECRET_ACCESS_KEY, LITESTREAM_ENDPOINT).";
    };
  };

  config = lib.mkIf cfg.enable {
    systemd.services.atalariq-cms = {
      description = "atalariq.dev PocketBase CMS";
      after = [ "network-online.target" ];
      wants = [ "network-online.target" ];
      wantedBy = [ "multi-user.target" ];
      path = [ pkgs.vips ];
      serviceConfig = {
        DynamicUser = true;
        StateDirectory = "atalariq-cms";
        WorkingDirectory = cfg.dataDir;
        ExecStart = "${cfg.package}/bin/cms serve --http=${cfg.listenAddress} --dir=${cfg.dataDir}/pb_data";
        Restart = "on-failure";
        RestartSec = "5s";
        NoNewPrivileges = true;
        PrivateTmp = true;
        ProtectSystem = "strict";
        ProtectHome = true;
      };
    };

    systemd.services.atalariq-cms-litestream = lib.mkIf (cfg.environmentFile != null) {
      description = "Litestream SQLite replication for atalariq-cms to Cloudflare R2";
      after = [ "atalariq-cms.service" "network-online.target" ];
      wants = [ "network-online.target" ];
      wantedBy = [ "multi-user.target" ];
      serviceConfig = {
        DynamicUser = true;
        StateDirectory = "atalariq-cms";
        EnvironmentFile = cfg.environmentFile;
        ExecStart = "${pkgs.litestream}/bin/litestream replicate -config ${./litestream.yml}";
        Restart = "on-failure";
        RestartSec = "10s";
      };
    };
  };
}
