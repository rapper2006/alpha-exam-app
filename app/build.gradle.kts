plugins {
    id("com.android.application")
}

android {
    namespace = "com.alpha.examapp"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.alpha.examapp"
        minSdk = 24
        targetSdk = 34
        versionCode = 5
        versionName = "1.0.4"
    }

    val ksPath = System.getenv("ALPHA_KEYSTORE_PATH")
    val hasPermKey = !ksPath.isNullOrBlank() && file(ksPath).exists()

    signingConfigs {
        if (hasPermKey) {
            create("alphaPerm") {
                storeFile = file(ksPath)
                storePassword = System.getenv("ALPHA_STORE_PASSWORD") ?: ""
                keyAlias = System.getenv("ALPHA_KEY_ALIAS") ?: "alpha_key"
                keyPassword = System.getenv("ALPHA_KEY_PASSWORD") ?: ""
            }
        }
    }

    buildTypes {
        debug {
            isMinifyEnabled = false
            if (hasPermKey) {
                signingConfig = signingConfigs.getByName("alphaPerm")
            }
        }
        release {
            isMinifyEnabled = false
            if (hasPermKey) {
                signingConfig = signingConfigs.getByName("alphaPerm")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(platform("org.jetbrains.kotlin:kotlin-bom:1.8.22"))
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.gms:play-services-auth:21.2.0")
}
