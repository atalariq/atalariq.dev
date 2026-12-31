{
  description = "atalariq.dev PocketBase CMS (EXIF-stripping libvips + Goldmark hooks)";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  };

  outputs = { self, nixpkgs }:
    let
      systems = [ "x86_64-linux" "aarch64-linux" ];
      forAllSystems = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
    in
    {
      packages = forAllSystems (pkgs: {
        default = pkgs.buildGoModule {
          pname = "atalariq-cms";
          version = "0.1.0";
          src = ./.;
          vendorHash = "sha256-nOs9cJcs3S+AIB9IzIcYfzuR89+fF8rmZvBdTC40R8I=";
          env.CGO_ENABLED = 0;
          nativeBuildInputs = [ pkgs.makeWrapper ];
          postInstall = ''
            wrapProgram $out/bin/cms \
              --prefix PATH : ${pkgs.lib.makeBinPath [ pkgs.vips ]}
          '';
        };
      });

      devShells = forAllSystems (pkgs: {
        default = pkgs.mkShell {
          packages = [ pkgs.go pkgs.vips pkgs.litestream ];
        };
      });

      nixosModules.default = import ./nixos-module.nix;
    };
}
