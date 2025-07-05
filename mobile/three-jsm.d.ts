
declare module 'three/examples/jsm/loaders/GLTFLoader' {
    import { Group, AnimationClip, Camera } from 'three'; // Importe les types nécessaires de Three.js

    export class GLTFLoader {
        // Vous pouvez ajouter des méthodes ou propriétés si vous en avez besoin pour le typage,
        // mais pour l'utilisation de base, la déclaration de la classe suffit.
        load(
            url: string,
            onLoad: (gltf: GLTF) => void,
            onProgress?: (event: ProgressEvent) => void,
            onError?: (event: ErrorEvent) => void
        ): void;
    }

    // Déclare explicitement l'interface GLTF
    export interface GLTF {
        animations: AnimationClip[];
        scene: Group;
        scenes: Group[];
        cameras: Camera[];
        asset: {
            copyright?: string;
            generator?: string;
            version?: string;
            minVersion?: string;
            extensions?: any;
            extras?: any;
        };
        // Ajoutez d'autres propriétés si votre modèle GLTF les utilise et que vous avez besoin de les typer
    }
}

// Déclare le module OrbitControls et exporte la classe OrbitControls
declare module 'three/examples/jsm/controls/OrbitControls' {
    import { Camera, EventDispatcher } from 'three';

    export class OrbitControls extends EventDispatcher {
        constructor(object: Camera, domElement?: HTMLElement);
        // Ajoutez d'autres propriétés ou méthodes si vous en avez besoin pour le typage
        enableDamping: boolean;
        dampingFactor: number;
        screenSpacePanning: boolean;
        minDistance: number;
        maxDistance: number;
        target: THREE.Vector3;
        update(): void;
        dispose(): void;
    }
}
