from flask import Flask, request, jsonify, send_from_directory
import os
import uuid
import subprocess
from pathlib import Path
import shutil
import stat
import cv2  # pip install opencv-python numpy

app = Flask(__name__)

# --- Configurations globales ---
MESHROOM_PATH = Path(r"C:\Users\Win10\Desktop\backend\Meshroom-2023.3.0\meshroom_batch.exe")
BASE_UPLOAD_FOLDER = Path(r"C:\Users\Win10\Desktop\backend\uploads")
BASE_OUTPUT_FOLDER = Path(r"C:\Users\Win10\Desktop\backend\outputs")
OBJ2GLTF_CMD_PATH = Path(r"C:\Users\Win10\AppData\Roaming\npm\obj2gltf.cmd")

MIN_PHOTOS = 4
MAX_PHOTOS = 20

# NOUVELLE CONSTANTE POUR LE DOSSIER GLB STATIQUE (si vous l'utilisez)
STATIC_GLB_FOLDER = Path(r"C:\Users\Win10\Desktop\backend\glb")


# --- Fonctions utilitaires ---

def create_dir_with_permissions(path: Path):
    path.mkdir(parents=True, exist_ok=True)
    try:
        os.chmod(path, stat.S_IRWXU | stat.S_IRWXG | stat.S_IRWXO)
    except Exception as e:
        print(f"⚠️ Warning chmod: {e}")

def run_meshroom_command(input_folder: Path, output_folder: Path):
    create_dir_with_permissions(output_folder)
    cache_dir = output_folder / "cache"
    create_dir_with_permissions(cache_dir)

    try:
        test_file = cache_dir / "permission_test.txt"
        test_file.touch()
        test_file.unlink()
    except Exception as e:
        print(f"⚠️ Warning permission test failed in cache: {e}")

    command = [
        str(MESHROOM_PATH),
        "--input", str(input_folder),
        "--output", str(output_folder),
        "--cache", str(cache_dir),
        "--forceStatus",
        "--paramOverrides",
            "Texturing.textureSide=1024",
            "Texturing.downscale=2",
            "FeatureMatching.maxMatches=20000",
            "FeatureExtraction.describerTypes=sift",
        "-v", "info"
    ]

    print(f"🚀 Lancement Meshroom : {' '.join(command)}")
    try:
        result = subprocess.run(command, capture_output=True, text=True, timeout=7200)
        print(result.stdout)
        print(result.stderr)
        if result.returncode != 0:
            print(f"❌ Meshroom failed with code {result.returncode}")
            return False
        return True
    except subprocess.TimeoutExpired:
        print(f"❌ Meshroom timeout after 2 hours")
        if output_folder.exists():
            shutil.rmtree(output_folder, ignore_errors=True)
        return False
    except Exception as e:
        print(f"❌ Meshroom unexpected error: {e}")
        if output_folder.exists():
            shutil.rmtree(output_folder, ignore_errors=True)
        return False

def find_meshroom_output_obj(base_output_folder: Path):
    search_path = base_output_folder / "cache" / "Texturing"
    if not search_path.exists():
        return None, None, None
    for sub_dir in search_path.iterdir():
        if sub_dir.is_dir():
            obj_file = sub_dir / "texturedMesh.obj"
            mtl_file = sub_dir / "texturedMesh.mtl"
            if obj_file.exists() and mtl_file.exists():
                return obj_file, mtl_file, sub_dir
    return None, None, None

def convert_exr_to_jpg_and_update_mtl(model_dir: Path, mtl_file: Path):
    if not mtl_file.exists():
        print(f"❌ MTL file missing: {mtl_file}")
        return False

    updated_lines = []
    has_exr = False
    with open(mtl_file, "r", encoding="utf-8") as f:
        for line in f:
            stripped = line.strip()
            if stripped.lower().startswith("map_kd") and stripped.endswith(".exr"):
                has_exr = True
                exr_name = stripped.split()[-1]
                exr_path = model_dir / exr_name
                jpg_name = exr_path.with_suffix(".jpg").name
                jpg_path = model_dir / jpg_name

                if not exr_path.exists():
                    print(f"⚠️ EXR missing: {exr_path}")
                    updated_lines.append(line)
                    continue

                try:
                    img = cv2.imread(str(exr_path), cv2.IMREAD_UNCHANGED)
                    if img is not None:
                        if img.dtype == "float32":
                            img = cv2.normalize(img, None, 0, 255, cv2.NORM_MINMAX)
                            img = img.astype("uint8")
                        cv2.imwrite(str(jpg_path), img)
                        print(f"✔️ Converted {exr_name} to {jpg_name}")
                        updated_lines.append(f"map_Kd {jpg_name}\n")
                    else:
                        print(f"❌ Failed reading EXR {exr_name}")
                        updated_lines.append(line)
                except Exception as e:
                    print(f"❌ Exception converting {exr_name}: {e}")
                    updated_lines.append(line)
            else:
                updated_lines.append(line)

    if not has_exr:
        print("ℹ️ No EXR textures found in MTL.")
        return True

    try:
        with open(mtl_file, "w", encoding="utf-8") as f:
            f.writelines(updated_lines)
        print("✔️ Updated MTL with JPG textures")
        return True
    except Exception as e:
        print(f"❌ Failed to write updated MTL: {e}")
        return False

def generate_glb_with_obj2gltf(obj_path: Path, output_glb: Path):
    """
    Convertit un modèle 3D au format OBJ (avec son MTL et ses textures) en GLB.
    Utilise l'outil obj2gltf.
    """
    if not OBJ2GLTF_CMD_PATH.exists():
        print(f"❌ obj2gltf.cmd not found at {OBJ2GLTF_CMD_PATH}")
        return False

    command = [
        str(OBJ2GLTF_CMD_PATH),
        "-i", str(obj_path),
        "-o", str(output_glb),
        "--embed"
    ]

    print(f"🚀 Lancement obj2gltf : {' '.join(command)}")
    try:
        result = subprocess.run(command, capture_output=True, text=True, check=True)
        print(result.stdout)
        print(result.stderr) # Afficher stderr de obj2gltf
        return True
    except subprocess.CalledProcessError as e:
        print(f"❌ obj2gltf error code {e.returncode}: {e.stderr}")
        return False
    except Exception as e:
        print(f"❌ obj2gltf unexpected error: {e}")
        return False

# MODIFIÉ : Ajout du paramètre model_name
def save_uploaded_images(files, base_upload_folder: Path, model_name: str):
    """
    Sauvegarde les images uploadées dans un dossier de projet unique.
    Le nom du dossier inclut le nom du modèle fourni par l'utilisateur.
    """
    if not files or len(files) < MIN_PHOTOS:
        raise ValueError(f"Minimum {MIN_PHOTOS} photos required, got {len(files) if files else 0}")
    if len(files) > MAX_PHOTOS:
        files = files[:MAX_PHOTOS] # Tronque à MAX_PHOTOS si plus sont envoyées

    # Crée un ID de projet unique basé sur le nom du modèle et un UUID court
    # Ceci garantit que les noms de dossiers sont à la fois lisibles et uniques
    cleaned_model_name = "".join(c if c.isalnum() or c in ('-', '_') else '_' for c in model_name).strip()
    if not cleaned_model_name:
        cleaned_model_name = "untitled_model"
    
    unique_project_id = f"{cleaned_model_name}_{str(uuid.uuid4())[:8]}" # Ex: "MaStatue_abcdef12"

    project_folder = base_upload_folder / unique_project_id
    create_dir_with_permissions(project_folder)

    for i, file in enumerate(files):
        ext = Path(file.filename).suffix.lower()
        if ext not in ['.jpg', '.jpeg', '.png']:
            shutil.rmtree(project_folder, ignore_errors=True)
            raise ValueError(f"Unsupported file extension: {ext}")
        filename = f"photo_{i:03d}{ext}"
        file.save(project_folder / filename)

    return unique_project_id, project_folder

# MODIFIÉ : Ajout du paramètre final_model_name
def process_images_folder(input_folder: Path, final_model_name: str):
    """
    Traite les images dans input_folder pour créer un modèle 3D et le convertir en GLB.
    Le modèle GLB final sera nommé d'après final_model_name.
    """
    # L'ID du projet pour le dossier de sortie est l'ID généré par save_uploaded_images
    project_id = input_folder.name 
    output_folder = BASE_OUTPUT_FOLDER / project_id
    create_dir_with_permissions(output_folder)

    # Étape 1: Exécuter Meshroom
    success = run_meshroom_command(input_folder, output_folder)
    if not success:
        raise RuntimeError("Meshroom processing failed")

    # Étape 2: Trouver les fichiers OBJ/MTL/textures générés par Meshroom
    obj_path_meshroom_cache, mtl_path_meshroom_cache, textures_dir_meshroom_cache = find_meshroom_output_obj(output_folder)
    if not obj_path_meshroom_cache or not mtl_path_meshroom_cache:
        raise RuntimeError("OBJ/MTL files not found after Meshroom. Check Meshroom logs.")

    # Étape 3: Copier les fichiers OBJ, MTL, et textures EXR vers le dossier de sortie du projet
    # Renomme le OBJ et MTL avec le nom du modèle spécifié par l'utilisateur
    final_obj_path = output_folder / f"{final_model_name}.obj"
    final_mtl_path = output_folder / f"{final_model_name}.mtl"
    
    shutil.copy(obj_path_meshroom_cache, final_obj_path)
    shutil.copy(mtl_path_meshroom_cache, final_mtl_path)
    # Copier toutes les textures EXR (et potentiellement autres)
    for exr_file in textures_dir_meshroom_cache.glob('texture_*.exr'):
        shutil.copy(exr_file, output_folder / exr_file.name) # Les textures gardent leur nom original (UDIMs)

    # Étape 4: Convertir les textures EXR en JPG et mettre à jour MTL
    success = convert_exr_to_jpg_and_update_mtl(output_folder, final_mtl_path)
    if not success:
        raise RuntimeError("Texture conversion (EXR to JPG) failed.")

    # Étape 5: Générer le GLB avec obj2gltf
    glb_path = output_folder / f"{final_model_name}.glb" # Le GLB aura le nom spécifié
    success = generate_glb_with_obj2gltf(final_obj_path, glb_path)
    if not success:
        raise RuntimeError("GLB conversion failed.")

    return project_id, glb_path

# --- Flask endpoint ---

@app.route('/upload', methods=['POST'])
def upload():
    try:
        # Récupérer le nom du modèle depuis le FormData (request.form)
        model_name = request.form.get('model_name') 
        if not model_name:
            return jsonify({"error": "Model name is required. Please provide a 'model_name' field."}), 400
        
        # Nettoyer et valider le nom du modèle pour des raisons de sécurité et de conformité aux noms de fichiers
        # Remplacer les caractères non alphanumériques (sauf -, _) par des underscores
        cleaned_model_name = "".join(c if c.isalnum() or c in ('-', '_') else '_' for c in model_name).strip()
        if not cleaned_model_name: # Si après nettoyage le nom est vide
            cleaned_model_name = "untitled_model" # Nom par défaut

        # 1. Validation de l'upload des photos
        if 'photos' not in request.files:
            return jsonify({"error": "No 'photos' files received. Ensure the form field name is 'photos'."}), 400

        files = request.files.getlist('photos')
        
        # 2. Sauvegarde des images uploadées et création du dossier du projet
        # Passons le cleaned_model_name à save_uploaded_images
        project_id, upload_folder = save_uploaded_images(files, BASE_UPLOAD_FOLDER, cleaned_model_name)
        
        # 3. Traitement des images (Meshroom, conversion textures, conversion GLB)
        # Le project_id retourné par process_images_folder sera le même que celui d'upload_folder.name
        # Le glb_path est le chemin absolu du fichier GLB généré.
        project_id_for_output_folder, glb_path = process_images_folder(upload_folder, cleaned_model_name)

        # 4. Retourne la réponse JSON avec l'URL du GLB
        relative_model_url = f"/models/{project_id_for_output_folder}/{glb_path.name}"
        return jsonify({
            "success": True,
            "project_id": project_id_for_output_folder,
            "model_name": cleaned_model_name, # Renvoie le nom nettoyé pour confirmation
            "model_url": relative_model_url
        })
    except ValueError as e: # Pour les erreurs soulevées par save_uploaded_images
        print(f"Client error: {e}")
        return jsonify({"error": str(e)}), 400
    except RuntimeError as e: # Pour les erreurs soulevées par process_images_folder
        print(f"Processing error: {e}")
        # Tenter de nettoyer les dossiers temporaires en cas d'erreur de traitement
        # (Note: process_images_folder nettoie déjà son output_folder en cas d'échec de Meshroom)
        if 'upload_folder' in locals() and upload_folder.exists():
            shutil.rmtree(upload_folder, ignore_errors=True)
        # Note: output_folder n'est pas directement dans le scope de ce except,
        # mais il est nettoyé par process_images_folder si une RuntimeError est levée
        # et si Meshroom_command a créé le dossier.
        return jsonify({"error": f"Processing failed: {e}"}), 500
    except Exception as e:
        print(f"Unexpected server error: {e}", exc_info=True)
        # Nettoie les dossiers générés en cas d'erreur globale
        if 'upload_folder' in locals() and upload_folder.exists():
            shutil.rmtree(upload_folder, ignore_errors=True)
        # Ici aussi, output_folder n'est pas garanti d'exister ou d'être accessible
        # si l'erreur survient très tôt.
        return jsonify({"error": f"An unexpected error occurred: {str(e)}"}), 500
        
# Correction pour la route serve_uploaded_photo : elle doit être au niveau de l'application
@app.route('/uploaded_photos/<project_id>/<filename>')
def serve_uploaded_photo(project_id, filename):
    """
    Sert une photo spécifique depuis le dossier d'upload d'un projet donné.
    """
    folder = BASE_UPLOAD_FOLDER / project_id # Point vers le dossier d'upload
    file_path = folder / filename

    if not folder.is_dir() or not file_path.exists():
        return jsonify({"error": "Uploaded photo not found"}), 404

    # Sécurité: empêcher le traversal path
    try:
        if not file_path.resolve().is_relative_to(folder.resolve()):
            return jsonify({"error": "Access denied"}), 403
    except AttributeError: # Python < 3.9 workaround
        if str(file_path.resolve()).startswith(str(folder.resolve())) is False:
            return jsonify({"error": "Access denied"}), 403

    # Servir le fichier image
    # Déterminez le mimetype en fonction de l'extension du fichier
    mimetype = None
    if filename.lower().endswith(('.png')):
        mimetype = 'image/png'
    elif filename.lower().endswith(('.jpg', '.jpeg')):
        mimetype = 'image/jpeg'
    # Ajoutez d'autres types si nécessaire

    return send_from_directory(folder, filename, as_attachment=False, mimetype=mimetype)

@app.route('/models/<project_id>/<filename>')
def serve_model(project_id, filename):
    folder = BASE_OUTPUT_FOLDER / project_id
    file_path = folder / filename

    if not folder.is_dir() or not file_path.exists():
        return jsonify({"error": "Model file not found"}), 404

    # Pour la sécurité, empêcher le traversal path
    try:
        if not file_path.resolve().is_relative_to(folder.resolve()):
            return jsonify({"error": "Access denied"}), 403
    except AttributeError:
        # Python < 3.9 workaround
        if str(file_path.resolve()).startswith(str(folder.resolve())) is False:
            return jsonify({"error": "Access denied"}), 403

    return send_from_directory(folder, filename, as_attachment=False)

# NOUVELLE ROUTE POUR LES GLB STATIQUES
@app.route('/static_glb/<filename>')
def serve_static_glb(filename):
    """
    Sert un fichier GLB depuis le répertoire STATIC_GLB_FOLDER.
    """
    # Vérification de sécurité: s'assurer que le fichier demandé est bien dans le répertoire
    # et ne tente pas d'accéder à des répertoires parents.
    absolute_path = (STATIC_GLB_FOLDER / filename).resolve()
    if not absolute_path.is_relative_to(STATIC_GLB_FOLDER):
        return jsonify({"error": "Access denied. Requested file is not within the static GLB directory."}), 403

    try:
        # Assurez-vous que le fichier existe avant de tenter de le servir
        if not absolute_path.is_file():
            return jsonify({"error": f"File '{filename}' not found in static GLB directory."}), 404

        # Servir le fichier GLB avec le type MIME correct
        return send_from_directory(
            STATIC_GLB_FOLDER,
            filename,
            as_attachment=False,
            mimetype='model/gltf-binary' # Type MIME pour les fichiers GLB
        )
    except Exception as e:
        print(f"ERREUR lors du service du fichier GLB statique {filename}: {str(e)}", exc_info=True)
        return jsonify({"error": f"Error serving static GLB file: {str(e)}"}), 500


if __name__ == '__main__':
    create_dir_with_permissions(BASE_UPLOAD_FOLDER)
    create_dir_with_permissions(BASE_OUTPUT_FOLDER)
    # Assurez-vous que le dossier GLB statique existe aussi
    create_dir_with_permissions(STATIC_GLB_FOLDER) 
    app.run(host='0.0.0.0', port=5000, debug=True)