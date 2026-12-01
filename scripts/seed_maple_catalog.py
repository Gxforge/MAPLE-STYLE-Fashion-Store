#!/usr/bin/env python3
"""
MAPLE STYLE | Fashion Store — Procesador de Imágenes WebP + Seeder Oficial a Supabase.
Convierte las fotos reales de 'tienda maple.zip' a WebP de alta nitidez, recorta barras
negras de capturas de pantalla, sube al bucket 'maple-products' e inserta el catálogo
completo en public.products con todos los precios actualizados (+2 USD sobre base).
"""
import concurrent.futures
import json
import urllib.request
import urllib.error
from pathlib import Path
from PIL import Image, ImageOps, ImageChops

import os
PROJECT_REF = "qnbtcoygumfibkdfxhdl"
SUPABASE_URL = os.environ.get("SUPABASE_URL", f"https://{PROJECT_REF}.supabase.co")
BUCKET = "maple-products"
SERVICE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

MANIFEST = json.loads(Path("/home/user/photo_sheets/manifest.json").read_text())
WEBP_DIR = Path("/home/user/webp_out")
WEBP_DIR.mkdir(parents=True, exist_ok=True)

# Recortes exactos para capturas con bordes negros o UI móvil
CUSTOM_CROPS = {
    26: "auto_black",
    29: "auto_black",
    30: "auto_black",
    34: "auto_black",
    104: (0, 148, 499, 875),
    170: (0, 148, 499, 885),
    181: "auto_black",
}

# Precios base y +2 USD por preset_id (exactamente según listado oficial del usuario)
PRESET_PRICES = {
    "m-suecas-rosa-palo": (35, 37, "calzado_mujer"),
    "m-suecas": (30, 32, "calzado_mujer"),
    "m-sandalias": (25, 27, "calzado_mujer"),
    "m-plataformas-negras": (35, 37, "calzado_mujer"),
    "m-tacones": (30, 32, "calzado_mujer"),
    "m-carteras": (20, 22, "relojes_accesorios"),
    "m-abrigos": (30, 32, "mujer"),
    "m-vestidos-largos": (27, 29, "mujer"),
    "m-vestidos-cortos": (25, 27, "mujer"),
    "m-pantalon-mezclilla": (35, 37, "mujer"),
    "m-conjuntos": (30, 32, "mujer"),
    "m-monos-dep-cortos": (18, 20, "mujer"),
    "m-monos-dep-largos": (20, 22, "mujer"),
    "m-conjuntos-dep": (20, 22, "mujer"),
    "m-licras": (10, 12, "mujer"),
    "m-enguatada-azul": (25, 27, "mujer"),
    "m-blusas": (15, 17, "mujer"),
    "m-short-negro": (10, 12, "mujer"),
    "h-pullover-nuevos": (25, 27, "hombre"),
    "h-pullover-demas": (22, 24, "hombre"),
    "h-camisa-azul": (22, 24, "hombre"),
    "h-suecas": (30, 32, "calzado_hombre"),
    "h-sandalias-negras": (30, 32, "calzado_hombre"),
    "h-abrigos": (35, 37, "hombre"),
    "h-mono": (30, 32, "hombre"),
    "h-shorpetas": (35, 37, "hombre"),
    "h-conjunto-abrigo-mono": (50, 52, "hombre"),
    "h-conjunto-short": (40, 42, "hombre"),
    "h-pantalon-mezclilla": (45, 47, "hombre"),
    "h-pantalon-vestir": (40, 42, "hombre"),
    "r-casio-cuadrado": (60, 62, "relojes_accesorios"),
    "r-casio-redondo-olevs": (80, 82, "relojes_accesorios"),
}

# (main_idx, extra_idxs, title, brand, category_id, preset_id, sizes, colors, fit_note, featured, badge_text)
ITEMS = [
    # --- ROOT ---
    (0, [], "Mono Urbano Negro Estampado Tribal", "SHEIN Man", "pantalones-shorpetas-hombre", "h-mono", ["M", "L"], ["Negro"], "Corte holgado streetwear", True, "TOP"),
    (1, [], "Pantalón de Mezclilla Wide Leg Lazos Laterales", "SHEIN", "jeans-abrigos-mujer", "m-pantalon-mezclilla", ["S", "M", "L"], ["Azul Denim"], "Tiro alto y pierna ancha con lazos", True, "TENDENCIA"),
    (2, [], "Short Negro Satén con Encaje", "SHEIN", "licras-shorts", "m-short-negro", ["XS", "S"], ["Negro"], "Cintura elástica cómoda", False, ""),

    # --- BATCH 01: Conjuntos de Short Hombre ($40 + 2 = $42) ---
    (3, [], "Conjunto Short & Oversize NY Crema & Café", "SHEIN Man", "conjuntos-hombre", "h-conjunto-short", ["XL", "XXL"], ["Crema", "Café"], "Set de 2 piezas tejido fresco", True, "NUEVO"),
    (4, [], "Conjunto Short & Oversize NY Gris & Negro", "SHEIN Man", "conjuntos-hombre", "h-conjunto-short", ["L"], ["Gris", "Negro"], "Set de 2 piezas urbano", False, ""),
    (5, [], "Conjunto Short & Desmangada Gris Jaspeado", "SHEIN Man", "conjuntos-hombre", "h-conjunto-short", ["XL", "XXL"], ["Gris Claro"], "Ideal para verano y gym", False, ""),
    (6, [], "Conjunto Short & Desmangada Gris Carbón Acid Wash", "GRDR", "conjuntos-hombre", "h-conjunto-short", ["M"], ["Gris Oscuro"], "Efecto lavado vintage", False, ""),

    # --- BATCH 02: Pantalones de Vestir Hombre ($40 + 2 = $42) ---
    (7, [], "Pantalón de Vestir Pinzas Café Chocolate", "SHEIN Man", "pantalones-shorpetas-hombre", "h-pantalon-vestir", ["M"], ["Café"], "Caída fluida elegante", False, ""),
    (8, [], "Pantalón de Vestir Pinzas Negro Clásico", "SHEIN Man", "pantalones-shorpetas-hombre", "h-pantalon-vestir", ["M", "L"], ["Negro"], "Corte recto sastre", True, "ELEGANTE"),
    (9, [], "Pantalón de Vestir Corte Recto Marrón Espresso", "SHEIN Man", "pantalones-shorpetas-hombre", "h-pantalon-vestir", ["L"], ["Marrón"], "Pinzas frontales de vestir", False, ""),

    # --- BATCH 03: Sandalias Negras y Suecas Hombre ($30 + 2 = $32) ---
    (10, [], "Sandalias Negras Doble Hebilla Confort Hombre", "Urban Step", "calzado-hombre", "h-sandalias-negras", ["40"], ["Negro"], "Suela ergonómica antideslizante", False, ""),
    (11, [], "Suecas Boston Gamuza Gris con Hebilla", "Boston", "calzado-hombre", "h-suecas", ["42"], ["Gris", "Negro"], "Disponible también en color negro", True, "TOP"),
    (12, [], "Suecas Boston Gamuza Arena Taupe con Hebilla", "Boston", "calzado-hombre", "h-suecas", ["42", "43"], ["Arena"], "Plantilla anatómica de corcho", False, ""),

    # --- BATCH 04: Relojes ($60+2=$62 Casio cuadrado, $80+2=$82 Casio redondo y Olevs) ---
    (13, [], "Reloj Olevs Cronógrafo Esfera Azul Acero Inoxidable", "OLEVS", "relojes", "r-casio-redondo-olevs", ["Única"], ["Plata", "Azul"], "Acero inoxidable · Fechador y subesferas", True, "VIP"),
    (14, [], "Reloj Casio Illuminator Cuadrado Digital Acero", "CASIO", "relojes", "r-casio-cuadrado", ["Única"], ["Plata"], "Clásico retro con luz electroluminiscente y alarma", True, "ORIGINAL"),
    (15, [], "Reloj Casio Redondo Análogo Esfera Azul Acero", "CASIO", "relojes", "r-casio-redondo-olevs", ["Única"], ["Plata", "Azul"], "Resistente al agua · Fechador", True, "VIP"),

    # --- BATCH 05: Pullovers, Desmangadas y Camisa Azul Hombre ---
    (16, [], "Pullover Polo Crema & Cuello Café Bordado", "SHEIN Man", "pullovers-camisas", "h-pullover-nuevos", ["L", "XL"], ["Crema", "Café"], "Nueva colección tejido piqué suave", True, "NUEVO"),
    (17, [], "Desmangada Tejida Negra Ribete Blanco", "SHEIN Man", "pullovers-camisas", "h-pullover-nuevos", ["L"], ["Negro"], "Nueva colección punto acanalado", False, "NUEVO"),
    (18, [], "Pullover Polo Tricolor Gris Blanco & Marino", "SHEIN Man", "pullovers-camisas", "h-pullover-nuevos", ["L", "XL"], ["Gris", "Azul Marino"], "Cuello abierto sin botones", False, "NUEVO"),
    (19, [], "Pullover Polo Rayas New York Blanco & Negro", "SHEIN Man", "pullovers-camisas", "h-pullover-nuevos", ["L"], ["Blanco", "Negro"], "Estilo baseball urbano", True, "TOP"),
    (20, [], "Pullover Texturizado Blanco Zipper Cuello Marino", "SHEIN Man", "pullovers-camisas", "h-pullover-nuevos", ["L", "XL"], ["Blanco", "Marino"], "Tejido relieve premium con cierre", False, "NUEVO"),
    (21, [], "Pullover Cuello V Café & Franja Crema", "GRDR", "pullovers-camisas", "h-pullover-nuevos", ["XL"], ["Café", "Crema"], "Corte relajado moderno", False, "NUEVO"),
    (22, [], "Desmangada Acid Wash Cruces & Tachuelas", "SHEIN Man", "pullovers-camisas", "h-pullover-nuevos", ["L"], ["Gris Carbón"], "Edición limitada con pedrería", False, "EDICIÓN VIP"),
    (23, [], "Pullover Gráfico Negro 'The World Is Yours'", "SHEIN Man", "pullovers-camisas", "h-pullover-demas", ["L"], ["Negro"], "Estampado doble cara frente y espalda", False, ""),
    (24, [], "Pullover Cuello V Negro & Crema", "GRDR", "pullovers-camisas", "h-pullover-nuevos", ["L", "XL"], ["Negro", "Crema"], "Nueva temporada corte oversize", False, "NUEVO"),
    (25, [], "Desmangada Blanca Relieve 'Faith Over Fear'", "SHEIN Man", "pullovers-camisas", "h-pullover-nuevos", ["L"], ["Blanco"], "Letras en alto relieve en espalda", False, "NUEVO"),
    (26, [], "Pullover Oversize LA Beige Arena", "SHEIN Man", "pullovers-camisas", "h-pullover-demas", ["L", "XL"], ["Beige"], "Algodón fresco corte amplio", False, ""),
    (27, [], "Camisa Azul Celeste Plisada Manga Corta", "SHEIN Man", "pullovers-camisas", "h-camisa-azul", ["M", "L", "XL"], ["Azul Celeste"], "Textura vertical fresca que no se arruga", True, "DESTACADO"),
    (28, [], "Pullover Negro Gráfico Urbano Liberty", "FUTRZY", "pullovers-camisas", "h-pullover-demas", ["XL"], ["Negro"], "Corte urbano", False, ""),
    (29, [], "Desmangada Deportiva Amarilla Colombia", "Sport", "pullovers-camisas", "h-pullover-demas", ["L"], ["Amarillo"], "Tela fresca deportiva", False, ""),
    (30, [], "Pullover Negro Gráfico 'Speak No Evil'", "SHEIN Man", "pullovers-camisas", "h-pullover-demas", ["L"], ["Negro"], "Estampado frente y espalda", False, ""),

    # --- BATCH 06: Abrigos / Hoodies Hombre ($35 + 2 = $37) ---
    (31, [], "Abrigo Hoodie Rosa Sakura Cherry Blossom", "SHEIN Man", "abrigos-hoodies-hombre", "h-abrigos", ["M", "L"], ["Rosa Pastel"], "Estampado japonés en espalda y mangas", True, "TOP"),
    (32, [], "Abrigo Hoodie Blanco Térmico Afelpado", "SHEIN Man", "abrigos-hoodies-hombre", "h-abrigos", ["M", "L"], ["Blanco"], "Interior polar suave y cálido", False, ""),
    (33, [], "Abrigo Hoodie Gris 'New York' Oversize", "SHEIN Man", "abrigos-hoodies-hombre", "h-abrigos", ["M", "L"], ["Gris"], "Bolsillo canguro clásico", False, ""),
    (34, [], "Abrigo Hoodie Negro Minimalista", "SHEIN Man", "abrigos-hoodies-hombre", "h-abrigos", ["M", "L"], ["Negro"], "Básico imprescindible urbano", False, ""),
    (35, [], "Abrigo Hoodie Café Osito Bordado Plaid", "SHEIN Man", "abrigos-hoodies-hombre", "h-abrigos", ["M", "L"], ["Café"], "Parche bordado texturizado", True, "FAVORITO"),
    (36, [], "Abrigo Hoodie Gris Acid Wash Arte Japonés", "SHEIN Man", "abrigos-hoodies-hombre", "h-abrigos", ["L"], ["Gris Oscuro"], "Efecto deslavado vintage", False, ""),
    (37, [], "Abrigo Hoodie Gris Jaspeado Clásico", "SHEIN Man", "abrigos-hoodies-hombre", "h-abrigos", ["M", "L"], ["Gris"], "Capucha doble forro", False, ""),
    (38, [], "Abrigo Hoodie Blanco Jaspeado Nevado", "SHEIN Man", "abrigos-hoodies-hombre", "h-abrigos", ["M", "L"], ["Blanco Nevado"], "Tejido suave jaspeado", False, ""),

    # --- BATCH 07: Pantalones Mezclilla ($47) y Shorpetas ($37) Hombre ---
    (39, [], "Pantalón Mezclilla Cargo Azul Claro", "SHEIN Man", "pantalones-shorpetas-hombre", "h-pantalon-mezclilla", ["M", "L"], ["Azul Claro"], "Bolsillos laterales cargo corte recto", False, ""),
    (40, [], "Pantalón Mezclilla Baggy Gris Lavado", "SHEIN Man", "pantalones-shorpetas-hombre", "h-pantalon-mezclilla", ["M", "L"], ["Gris"], "Denim grueso estilo skater", True, "URBANO"),
    (41, [], "Shorpeta Mezclilla Gris Parches Estrellas", "SHEIN Man", "pantalones-shorpetas-hombre", "h-shorpetas", ["M"], ["Gris"], "Ruedo deshilachado streetwear", False, ""),
    (42, [], "Pantalón Mezclilla Azul Claro Bordados Rayo", "SHEIN Man", "pantalones-shorpetas-hombre", "h-pantalon-mezclilla", ["M"], ["Azul Claro"], "Detalles bordados en pierna", False, ""),
    (43, [], "Shorpeta Mezclilla Negra Pedrería & Estrellas", "SHEIN Man", "pantalones-shorpetas-hombre", "h-shorpetas", ["32"], ["Negro"], "Talla 32 con detalles brillantes", True, "EXCLUSIVO"),
    (44, [], "Pantalón Mezclilla Negro Ancho Cruces Strass", "SHEIN Man", "pantalones-shorpetas-hombre", "h-pantalon-mezclilla", ["M", "L"], ["Negro"], "Corte wide leg con pedrería", False, ""),

    # --- BATCH 08: Conjuntos de Abrigo y Mono Hombre ($50 + 2 = $52) ---
    (45, [], "Conjunto de Abrigo y Mono Bicolor Gris & Negro", "SHEIN Man", "conjuntos-hombre", "h-conjunto-abrigo-mono", ["M", "L"], ["Gris", "Negro"], "Set completo sudadera + jogger ancho", False, ""),
    (46, [], "Conjunto de Hoodie y Mono Gris 'Struggle'", "SHEIN Man", "conjuntos-hombre", "h-conjunto-abrigo-mono", ["M", "L"], ["Gris Claro"], "Set completo 2 piezas gráfico urbano", True, "SET VIP"),
    (47, [], "Conjunto Chaqueta Zipper y Mono Azul Marino", "SHEIN Man", "conjuntos-hombre", "h-conjunto-abrigo-mono", ["M", "L"], ["Azul Marino"], "Chaqueta con cierre + pantalón deportivo", False, ""),
    (48, [], "Conjunto de Hoodie y Mono Café Franja Crema", "SHEIN Man", "conjuntos-hombre", "h-conjunto-abrigo-mono", ["M", "L"], ["Café", "Crema"], "Set deportivo 2 piezas tendencia", False, ""),

    # --- BATCH 09: Carteras Mujer ($20 + 2 = $22) ---
    (49, [], "Cartera de Hombro Negra Doble Hebilla", "ModPU", "carteras", "m-carteras", ["Única"], ["Negro"], "Estilo Y2K cuero sintético suave", True, "TOP"),
    (50, [], "Cartera Negra Acolchada con Cadena Metálica", "SHEIN", "carteras", "m-carteras", ["Única"], ["Negro"], "Doble asa para hombro o cruzada", False, ""),
    (51, [], "Cartera Baguette Gamuza Gris Carbón Herraje Plata", "DEDOO", "carteras", "m-carteras", ["Única"], ["Gris Oscuro"], "Acabado aterciopelado elegante", False, ""),

    # --- BATCH 10: Tacones ($32), Sandalias ($27) y Plataformas Negras ($37) Mujer ---
    (52, [], "Tacones Mule Vino Charol Tiras Finas", "SHEIN", "tacones-plataformas", "m-tacones", ["37", "38", "39"], ["Vino"], "Tacón kitten cómodo y elegante", False, ""),
    (53, [], "Sandalias Planas Camel Corte Clásico H", "SHEIN", "sandalias-mujer", "m-sandalias", ["37", "38", "39"], ["Camel"], "Ideales para uso diario", False, ""),
    (54, [], "Sandalias Planas Blancas Tiras Cruzadas Detalle Dorado", "SHEIN", "sandalias-mujer", "m-sandalias", ["37", "38", "39"], ["Blanco"], "Diseño minimalista fresco", False, ""),
    (55, [], "Tacones Mule Crema Tira Fina", "SHEIN", "tacones-plataformas", "m-tacones", ["37", "38", "39"], ["Crema"], "Punta cuadrada moderna", False, ""),
    (56, [], "Plataformas Negras Cuña Alta Minimalista", "SHEIN", "tacones-plataformas", "m-plataformas-negras", ["37", "38", "39"], ["Negro"], "Altura estilizada ultra estable", True, "TENDENCIA"),
    (57, [], "Sandalias Bajas Negras Sdemin Tira Thong", "SDEMIN", "sandalias-mujer", "m-sandalias", ["37", "38", "39"], ["Negro"], "Plantilla acolchada suave", False, ""),
    (67, [58], "Sandalias Planas Café Hebilla Cuadrada Dorada", "Fashion", "sandalias-mujer", "m-sandalias", ["36", "37", "38"], ["Café"], "Herraje dorado de lujo", False, ""),
    (59, [], "Plataformas Negras Dazy Suela Chunky", "DAZY", "tacones-plataformas", "m-plataformas-negras", ["37", "38", "39"], ["Negro"], "Suela ancha ultra cómoda", True, "TOP"),
    (60, [], "Tacones Mule Animal Print Leopardo & Café", "SHEIN", "tacones-plataformas", "m-tacones", ["37", "38", "39"], ["Leopardo", "Café"], "Tendencia animal print", False, ""),
    (61, [], "Tacones Mule Negros Charol Tira Thong", "SHEIN", "tacones-plataformas", "m-tacones", ["39"], ["Negro"], "Acabado brillante elegante", False, ""),
    (62, [], "Sandalias Café Textura Peluche Cruzado", "SHEIN", "sandalias-mujer", "m-sandalias", ["37", "38", "39"], ["Café", "Crema"], "Suela confort anatómica", False, ""),
    (63, [], "Tacones Mule Blancos Punta Cuadrada", "SHEIN", "tacones-plataformas", "m-tacones", ["38", "39", "40"], ["Blanco"], "Tacón medio estilizado", False, ""),
    (64, [], "Sandalias Planas Negras Doble Tira Herraje Dorado", "XIXITIAO", "sandalias-mujer", "m-sandalias", ["38", "39"], ["Negro"], "Ligeras y versátiles", False, ""),
    (65, [66], "Tacones Slingback Vino Charol con Lazo", "SHEIN", "tacones-plataformas", "m-tacones", ["38", "39"], ["Vino"], "Punta fina y tira trasera ajustable", True, "ELEGANTE"),
    (68, [], "Sandalias Planas Negras Hebilla Dorada", "Fashion", "sandalias-mujer", "m-sandalias", ["38", "39"], ["Negro"], "Clásico elegante con herraje dorado", False, ""),
    (69, [], "Tacones Mule Blancos Doble Tira Fina", "SHEIN", "tacones-plataformas", "m-tacones", ["38", "40"], ["Blanco"], "Diseño delicado para salidas", False, ""),
    (70, [], "Tacones Bajos Café Chocolate Doble Tira", "SHEIN", "tacones-plataformas", "m-tacones", ["38", "40"], ["Café"], "Tacón kitten súper cómodo", False, ""),
    (71, [], "Tacones Mule Negros Tira Brillante Texturizada", "SHEIN", "tacones-plataformas", "m-tacones", ["38"], ["Negro"], "Detalle de brillo sutil", False, ""),
    (72, [], "Plataformas Negras Cuña Media Timeless", "SHEIN", "tacones-plataformas", "m-plataformas-negras", ["37"], ["Negro"], "Ultraligeras y antideslizantes", False, ""),
    (73, [], "Tacones Stiletto Negros Tiras Cruzadas al Tobillo", "SHEIN", "tacones-plataformas", "m-tacones", ["37", "38", "39"], ["Negro"], "Tacón copa para fiesta y noche", True, "NOCHE"),
    (74, [], "Tacones Bajos Negros Punta Cuadrada", "SHEIN", "tacones-plataformas", "m-tacones", ["38"], ["Negro"], "Diseño moderno minimalista", False, ""),
    (75, [], "Zapatos Slingback Tacón Bajo Café con Lazo", "SHEIN", "tacones-plataformas", "m-tacones", ["39"], ["Café"], "Tacón cuadrado cómodo todo el día", False, ""),
    (76, [], "Tacones Mule Negros Clásicos", "SHEIN", "tacones-plataformas", "m-tacones", ["37", "38", "39"], ["Negro"], "Combina con cualquier outfit", False, ""),

    # --- BATCH 11: Suecas Mujer ($30 + 2 = $32) ---
    (77, [], "Suecas Gamuza Beige Arena con Hebilla", "SHEIN", "suecas-mujer", "m-suecas", ["37", "38", "39"], ["Beige"], "Plantilla anatómica suave", True, "TENDENCIA"),
    (78, [], "Suecas Gamuza Café Oscuro con Hebilla", "SHEIN", "suecas-mujer", "m-suecas", ["37", "38", "39"], ["Café Oscuro"], "Gamuza aterciopelada", False, ""),
    (81, [80], "Suecas Tejidas Crema & Miel con Hebilla", "SHEIN", "suecas-mujer", "m-suecas", ["39"], ["Crema", "Miel"], "Tejido transpirable fresco", False, ""),
    (82, [], "Suecas Blancas Clásicas con Hebilla", "SHEIN", "suecas-mujer", "m-suecas", ["38"], ["Blanco"], "Suela corcho confort", False, ""),
    (83, [], "Suecas Gamuza Marfil Solecia", "SOLECIA", "suecas-mujer", "m-suecas", ["36", "37"], ["Marfil"], "Tono neutro combinable", False, ""),
    (84, [], "Suecas Gamuza Camel Hebilla Dorada", "SHEIN", "suecas-mujer", "m-suecas", ["39", "40"], ["Camel"], "Comodidad total para diario", False, ""),

    # --- BATCH 12: Monos Deportivos Cortos ($20), Largos ($22), Conjuntos Dep ($22), Licras ($12) ---
    (86, [], "Mono Deportivo Corto Espalda Cruzada Café", "SHEIN Sport", "deportivo-monos", "m-monos-dep-cortos", ["S", "M", "L"], ["Café"], "Efecto push-up sin costuras", True, "PUSH-UP"),
    (87, [], "Conjunto Deportivo Halter & Short Push-Up Lila", "SHEIN Sport", "deportivo-monos", "m-conjuntos-dep", ["S", "M"], ["Lila"], "Set 2 piezas espalda descubierta", False, ""),
    (88, [], "Mono Deportivo Corto Espalda Cruzada Fucsia", "SHEIN Sport", "deportivo-monos", "m-monos-dep-cortos", ["S", "M"], ["Fucsia"], "Tela elástica 4 direcciones", False, ""),
    (89, [], "Mono Deportivo Corto Seamless Espalda Abierta Café", "SHEIN Sport", "deportivo-monos", "m-monos-dep-cortos", ["S", "M"], ["Café"], "Realce natural seamless", False, ""),
    (90, [], "Mono Deportivo Corto Manga Corta Espalda Abierta Vino", "SHEIN Sport", "deportivo-monos", "m-monos-dep-cortos", ["S", "M"], ["Vino"], "Tejido compresión suave", False, ""),
    (91, [], "Conjunto Deportivo Top & Short Azul Cielo", "QSHOW", "deportivo-monos", "m-conjuntos-dep", ["S", "M"], ["Azul Cielo"], "Set 2 piezas sin costuras", False, ""),
    (92, [], "Mono Deportivo Corto Escote Redondo Café", "SHEIN Sport", "deportivo-monos", "m-monos-dep-cortos", ["S", "M"], ["Café"], "Manga corta ajuste moldeador", False, ""),
    (93, [], "Mono Deportivo Corto Manga Corta Azul Rey", "SHEIN Sport", "deportivo-monos", "m-monos-dep-cortos", ["S", "M"], ["Azul Rey"], "Espalda descubierta con realce", False, ""),
    (95, [94], "Licra Deportiva Push-Up Tie-Dye Azul", "SHEIN Sport", "licras-shorts", "m-licras", ["S", "M", "L"], ["Azul Tie-Dye"], "Cintura alta moldeadora (disponible en azul)", True, "OFERTA $12"),
    (96, [], "Mono Deportivo Largo Asimétrico Negro Tummy Control", "SHEIN Sport", "deportivo-monos", "m-monos-dep-largos", ["S", "M", "L"], ["Negro"], "Compresión abdominal estilizada", True, "TOP"),
    (97, [], "Mono Deportivo Corto Espalda Multitiras Ciruela", "SHEIN Sport", "deportivo-monos", "m-monos-dep-cortos", ["S", "M"], ["Ciruela"], "Diseño cruzado en espalda", False, ""),
    (98, [], "Mono Deportivo Largo Manga Corta Espalda Abierta Marino", "SHEIN Sport", "deportivo-monos", "m-monos-dep-largos", ["S", "M"], ["Azul Marino"], "Tejido seamless 4-way stretch", False, ""),
    (99, [], "Licra Deportiva Push-Up Azul Rey", "SHEIN Sport", "licras-shorts", "m-licras", ["S", "M", "L"], ["Azul Rey"], "Fruncido trasero push-up", False, ""),
    (100, [], "Mono Deportivo Corto Tirantes Vino", "SHEIN Sport", "deportivo-monos", "m-monos-dep-cortos", ["S", "M"], ["Vino"], "Cómodo para gym o casual", False, ""),
    (101, [], "Licra Deportiva Textura Leopardo Cintura Cruzada Negra", "SHEIN Sport", "licras-shorts", "m-licras", ["S", "M"], ["Negro"], "Disponible en color negro textura", False, ""),
    (102, [], "Mono Deportivo Corto Básico Negro", "SHEIN Sport", "deportivo-monos", "m-monos-dep-cortos", ["S", "M", "L"], ["Negro"], "Un básico infaltable", False, ""),
    (103, [], "Licra Deportiva Tie-Dye Azul Marino Curve", "SHEIN Curve", "licras-shorts", "m-licras", ["M", "L", "XL"], ["Azul Marino"], "Tiro alto gran elasticidad", False, ""),
    (104, [], "Mono Deportivo Largo Espalda Cruzada", "SHEIN Sport", "deportivo-monos", "m-monos-dep-largos", ["S", "M"], ["Negro", "Rojo"], "Consulta color disponible", False, ""),
    (105, [], "Mono Deportivo Largo Cut-Out Frontal", "SHEIN Sport", "deportivo-monos", "m-monos-dep-largos", ["S", "M"], ["Negro"], "Disponible en color negro", False, ""),
    (106, [], "Mono Deportivo Corto Seamless Gris Grafito", "SHEIN Sport", "deportivo-monos", "m-monos-dep-cortos", ["S", "M"], ["Gris Oscuro"], "Espalda abierta efecto push-up", False, ""),
    (107, [], "Mono Deportivo Corto Espalda Cruzada Azul Hielo", "SHEIN Sport", "deportivo-monos", "m-monos-dep-cortos", ["S", "M"], ["Azul Claro"], "Suave y fresco", False, ""),

    # --- BATCH 13: Blusas & Corsets Mujer ($15 + 2 = $17) ---
    (108, [], "Blusa Satén Café Cuello Alto con Encaje", "SHEIN", "blusas-corsets", "m-blusas", ["S", "M"], ["Café"], " Bajo asimétrico con encaje fino", False, ""),
    (109, [], "Top Halter Satén Vino con Encaje", "SHEIN", "blusas-corsets", "m-blusas", ["S", "M"], ["Vino"], "Espalda descubierta con lazo", True, "TOP $17"),
    (110, [], "Blusa Halter Asimétrica Satén Vino Encaje", "SHEIN", "blusas-corsets", "m-blusas", ["S", "M"], ["Vino"], "Caída fluida elegante", False, ""),
    (111, [], "Top Halter Acanalado Tonos Pastel & Lunares", "SHEIN", "blusas-corsets", "m-blusas", ["S", "M"], ["Amarillo Pastel", "Lunares"], "Disponible en amarillo suave y lunares", False, ""),
    (112, [], "Top Halter Satén Negro con Encaje", "SHEIN", "blusas-corsets", "m-blusas", ["S", "M"], ["Negro"], "Ideal para outfits de noche", False, ""),
    (113, [], "Blusa Asimétrica Un Hombro Amarilla Pastel", "SHEIN", "blusas-corsets", "m-blusas", ["S", "M"], ["Amarillo"], "Drapeado lateral favorecedor", False, ""),
    (114, [], "Blusa Halter Cuello Drapeado Satén Café", "SHEIN Petite", "blusas-corsets", "m-blusas", ["S", "M"], ["Café"], "Acabado sedoso elegante", False, ""),
    (115, [], "Blusa Halter Cruzada Satén Café con Encaje", "SHEIN", "blusas-corsets", "m-blusas", ["S", "M"], ["Café"], "Detalle lencero en borde", False, ""),
    (116, [], "Top Un Hombro Nudo Cut-Out Verde Olivo", "SHEIN", "blusas-corsets", "m-blusas", ["S", "M"], ["Verde Olivo"], "Ajuste elástico estilizado", False, ""),
    (117, [], "Blusa Espalda Descubierta Crema Lunares", "Siren Gaze", "blusas-corsets", "m-blusas", ["S", "M"], ["Crema"], "Diseño largo asimétrico con amarre", False, ""),
    (118, [], "Blusa Lencera Blanca Asimétrica Encaje Negro", "SHEIN", "blusas-corsets", "m-blusas", ["M"], ["Blanco", "Negro"], "Contraste blanco y encaje negro", False, ""),
    (119, [], "Bustier Champagne Encaje Floral & Perlas", "SHEIN", "blusas-corsets", "m-blusas", ["S", "M"], ["Champagne"], "Copas estructuradas con bordado", True, "DELICADO"),
    (120, [], "Corset Strapless Escote Corazón Vino", "SHEIN", "blusas-corsets", "m-blusas", ["S", "M"], ["Vino"], "Varillas estilizadas que moldean la cintura", False, ""),
    (121, [], "Top Strapless Negro Herraje Dorado", "SHEIN", "blusas-corsets", "m-blusas", ["S", "M"], ["Negro"], "Detalle metálico orgánico central", False, ""),

    # --- BATCH 14: Conjuntos Mujer ($30 + 2 = $32) ---
    (122, [], "Conjunto Loungewear Beige Lazos Bordados", "SHEIN", "conjuntos-mujer", "m-conjuntos", ["S", "M"], ["Beige"], "Blusa y pantalón ancho ultra cómodo", True, "TENDENCIA"),
    (123, [], "Conjunto Crop & Pantalón Rayas Café", "SHEIN", "conjuntos-mujer", "m-conjuntos", ["S", "M"], ["Café"], "Estilo relajado moderno", False, ""),
    (124, [], "Conjunto Blanco Manga Acampanada & Palazzo", "SHEIN", "conjuntos-mujer", "m-conjuntos", ["S", "M"], ["Blanco"], "Elegante para eventos o salidas", True, "ELEGANTE"),
    (125, [], "Conjunto Lino Arena Top Peplum & Pantalón", "SHEIN", "conjuntos-mujer", "m-conjuntos", ["S", "M"], ["Arena"], "Espalda descubierta fresca", False, ""),
    (126, [], "Conjunto Beige Top Un Hombro & Bermuda Sastre", "HAUTURE", "conjuntos-mujer", "m-conjuntos", ["S", "M"], ["Beige"], "Estilo old money minimalista", False, ""),
    (127, [], "Conjunto Chaleco Estrella & Minifalda Volantes Negro", "SHEIN", "conjuntos-mujer", "m-conjuntos", ["S", "M"], ["Negro"], "Set de 2 piezas con broche estrella", False, ""),
    (128, [], "Conjunto Halter Cut-Out & Falda Maxi Café", "SHEIN Bae", "conjuntos-mujer", "m-conjuntos", ["S", "M"], ["Café"], "Silueta estilizada de noche", False, ""),
    (129, [], "Conjunto Halter Encaje & Falda Maxi Vino", "SHEIN", "conjuntos-mujer", "m-conjuntos", ["M"], ["Vino"], "Talla M · Ideal para cena o fiesta", True, "NOCHE"),
    (130, [], "Conjunto Cárdigan Lazos & Short Café", "SHEIN", "conjuntos-mujer", "m-conjuntos", ["S", "M"], ["Café"], "Textura plisada ligera", False, ""),
    (131, [], "Conjunto Rosa Pastel Crop Top & Pantalón Flare", "SHEIN", "conjuntos-mujer", "m-conjuntos", ["S", "M"], ["Rosa"], "Moldea la figura con tela suave", False, ""),
    (132, [], "Conjunto Urbano Negro Lazos Bordados", "SHEIN", "conjuntos-mujer", "m-conjuntos", ["S", "M"], ["Negro"], "Camiseta corta + jogger holgado", False, ""),

    # --- BATCH 15: Vestidos Largos ($27+2=$29) y Vestidos Cortos ($25+2=$27) ---
    (133, [], "Vestido Corto Blanco Asimétrico con Encaje", "SHEIN", "vestidos-cortos", "m-vestidos-cortos", ["S", "M"], ["Blanco"], "Cintura entallada y borde lencero", False, ""),
    (134, [], "Vestido Largo Café Manga Larga Lazada Frontal", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Café"], "Tejido rib moldeador", False, ""),
    (135, [], "Vestido Largo Blanco Asimétrico Manga Larga", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Blanco"], "Corte escultural de gala", False, ""),
    (136, [], "Vestido Largo Amarillo Mantequilla Encaje Cintura", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Amarillo Pastel"], "Detalle transparente delicado", False, ""),
    (137, [], "Vestido Largo Café Espalda Descubierta Manga Larga", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Café"], "Realce de silueta sirena", False, ""),
    (138, [], "Vestido Largo Vino Halter Espalda Abierta", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Vino"], "Color vino tinto elegante", False, ""),
    (139, [], "Vestido Largo Blanco Un Hombro Corte Sirena", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Blanco"], "Ideal para eventos especiales", False, ""),
    (140, [], "Vestido Largo Vino Escote Drapeado Halter", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Vino"], "Caída satinada de lujo", True, "GALA"),
    (141, [], "Vestido Corto Vino Hombros Caídos Corset Encaje", "SHEIN", "vestidos-cortos", "m-vestidos-cortos", ["S"], ["Vino"], "Talla S · Detalle corset transparente", False, ""),
    (142, [], "Vestido Largo Negro Bustier Encaje & Falda Satén", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S"], ["Negro"], "Talla S · Alta costura nocturna", True, "VIP"),
    (143, [], "Vestido Largo Vino Tirantes Encaje Sirena", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S"], ["Vino"], "Talla S · Torso de encaje", False, ""),
    (144, [], "Vestido Largo Rojo Vino Espalda Baja Fruncido", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Vino"], "Tirantes anudados al hombro", False, ""),
    (145, [], "Vestido Largo Café Un Hombro Espalda Abierta", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Café"], "Fruncido trasero estilizado", False, ""),
    (146, [], "Vestido Largo Café Cut-Out Hebilla Dorada", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Café"], "Doble vista con espalda descubierta", False, ""),
    (147, [], "Vestido Largo Negro Cut-Out Hebilla Dorada", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["XS", "S"], ["Negro"], "Elegancia total con detalle en cadera", True, "TOP"),
    (148, [], "Vestido Largo Café Manga Larga Abertura Volante", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Café"], "Abertura lateral con caída en ondas", False, ""),
    (149, [], "Vestido Corto Satén Vino Falda Globo Volantes", "SHEIN", "vestidos-cortos", "m-vestidos-cortos", ["S", "M"], ["Vino"], "Diseño coqueto de fiesta", True, "NUEVO"),
    (150, [], "Vestido Largo Negro Manga Larga Espalda Profunda", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Negro"], "Clásico de impacto nocturno", False, ""),
    (151, [], "Vestido Corto Satén Negro Falda Globo Volantes", "SHEIN", "vestidos-cortos", "m-vestidos-cortos", ["S", "M"], ["Negro"], "Tirantes dobles finos", False, ""),
    (152, [], "Vestido Corto Verde Olivo Un Hombro Drapeado", "SHEIN", "vestidos-cortos", "m-vestidos-cortos", ["S"], ["Verde Olivo"], "Talla S · Ceñido favorecedor", False, ""),
    (153, [], "Vestido Largo Negro Manga Larga Silueta Clásica", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Negro"], "Tejido elástico suave", False, ""),
    (154, [], "Vestido Corto Satén Café Cuello Halter Encaje", "SHEIN", "vestidos-cortos", "m-vestidos-cortos", ["S"], ["Café"], "Talla S · Acabado sedoso", False, ""),
    (155, [], "Vestido Largo Café Escote Bardot Hombros Caídos", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Café"], "Realza cuello y hombros", False, ""),
    (156, [], "Vestido Largo Verde Pistacho Halter Espalda Baja", "Allurate", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Verde Pistacho"], "Textura fresca luminosa", False, ""),
    (157, [], "Vestido Corto Blanco Marfil Hombro Caído", "SHEIN", "vestidos-cortos", "m-vestidos-cortos", ["S", "M"], ["Blanco"], "Drapeado elegante en cintura", False, ""),
    (158, [], "Vestido Corto Satén Café Halter con Encaje", "SHEIN Petite", "vestidos-cortos", "m-vestidos-cortos", ["S", "M"], ["Café"], "Ideal para cena romántica", False, ""),
    (159, [], "Vestido Largo Café Lunares Asimétrico con Encaje", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Café"], "Tendencia polka dots con encaje", False, ""),
    (160, [], "Vestido Largo Asimétrico Satén Café Cuello Alto", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Café"], "Borde lencero diagonal", False, ""),
    (161, [], "Vestido Largo Café Tirantes Finos", "Pitira", "vestidos-largos", "m-vestidos-largos", ["XS", "S"], ["Café"], "Corte limpio minimalista", False, ""),
    (162, [], "Vestido Corto Café Halter Capas de Gasa", "SHEIN Bae", "vestidos-cortos", "m-vestidos-cortos", ["S", "M"], ["Café"], "Gasa ligera en tres tiempos", False, ""),
    (163, [], "Vestido Largo Vino Escote Bardot", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Vino"], "Ajuste perfecto cuerpo completo", False, ""),
    (164, [], "Vestido Largo Negro Tirantes Básicos", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Negro"], "Versátil para día o noche", False, ""),
    (165, [], "Vestido Largo Amarillo Pastel Halter Plisado", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["L"], ["Amarillo Pastel"], "Talla L · Ideal para playa o evento de día", False, ""),
    (166, [], "Vestido Corto Blanco Lunares Cuello Pañuelo", "SHEIN Petite", "vestidos-cortos", "m-vestidos-cortos", ["S", "M"], ["Blanco", "Negro"], "Lazo largo al cuello chic", False, ""),
    (167, [], "Vestido Corto Vino Un Hombro Broche Dorado", "Glamine", "vestidos-cortos", "m-vestidos-cortos", ["S", "M"], ["Vino"], "Forrado con abertura frontal elegante", False, ""),
    (168, [], "Vestido Corto Beige Lazada Frontal Corte A", "SHEIN", "vestidos-cortos", "m-vestidos-cortos", ["S", "M"], ["Beige"], "Estilo coquette fresco", False, ""),
    (169, [], "Vestido Largo Azul Marino Tirantes Sirena", "INAWLY", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Azul Marino"], "Estiliza la figura al máximo", False, ""),
    (170, [], "Vestido Corto Negro Escote V Ribete Encaje", "SHEIN", "vestidos-cortos", "m-vestidos-cortos", ["S", "M"], ["Negro"], "Detalle de flor y encaje asimétrico", False, ""),
    (171, [], "Vestido Largo Verde Olivo Cuello Alto Falda Fluida", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Verde Olivo"], "Cintura en V de caída amplia", False, ""),
    (172, [], "Vestido Largo Ciruela Halter Top Encaje", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Ciruela"], "Elegante combinación encaje + falda lisa", False, ""),
    (173, [], "Vestido Corto Encaje Floral Negro Fondo Nude", "SKYRAZE", "vestidos-cortos", "m-vestidos-cortos", ["S", "M"], ["Negro", "Nude"], "Completamente forrado", False, ""),
    (174, [], "Vestido Largo Crema Arena Tirantes Sirena", "INAWLY", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Crema"], "Tono neutro sofisticado", False, ""),
    (175, [], "Vestido Largo Rojo Pasión Halter Escote Profundo", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Rojo"], "Impacto garantizado en cualquier gala", True, "IMPACTO"),
    (176, [], "Vestido Corto Cuadros Vichy Rojo & Blanco", "SHEIN", "vestidos-cortos", "m-vestidos-cortos", ["S", "M"], ["Rojo", "Blanco"], "Fresco y juvenil para el día", False, ""),
    (177, [], "Vestido Largo Vino Espalda Descubierta con Lazo", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Vino"], "Detalle de lazo posterior", False, ""),
    (178, [], "Vestido Corto Café Lunares Blancos Halter", "INAWLY", "vestidos-cortos", "m-vestidos-cortos", ["S", "M"], ["Café", "Blanco"], "Escote V profundo y falda con vuelo", False, ""),
    (179, [], "Vestido Corto Satén Marfil Encaje Diagonal Negro", "SHEIN", "vestidos-cortos", "m-vestidos-cortos", ["S", "M"], ["Marfil", "Negro"], "Contraste lencero de tendencia", False, ""),
    (180, [], "Vestido Largo Asimétrico Satén Rojo con Encaje", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Rojo"], "Caída diagonal con encaje fino", False, ""),
    (181, [], "Vestido Largo Negro Halter Escote V", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Negro"], "Silueta larga clásica", False, ""),
    (182, [], "Vestido Corto Negro Lunares Blancos Halter", "SHEIN", "vestidos-cortos", "m-vestidos-cortos", ["M"], ["Negro", "Blanco"], "Talla M · Espalda descubierta", False, ""),
    (183, [], "Vestido Largo Asimétrico Satén Negro con Encaje", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S"], ["Negro"], "Talla S · Borde de encaje floral", False, ""),
    (184, [], "Vestido Largo Satén Verde Salvia Un Hombro", "Lumalex", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Verde Salvia"], "Brillo perlado de gala", True, "GALA"),
    (185, [], "Vestido Largo Café Strapless Franjas Mesh", "SHEIN", "vestidos-largos", "m-vestidos-largos", ["S", "M"], ["Café"], "Diseño sensual de noche", False, ""),
]


def convert_one_image(idx: int, dest_name: str) -> str:
    src = Path(MANIFEST[idx]["path"])
    out_path = WEBP_DIR / dest_name
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        rule = CUSTOM_CROPS.get(idx)
        if rule == "auto_black":
            bg = Image.new("RGB", im.size, (10, 10, 10))
            diff = ImageChops.subtract(im, bg)
            bbox = diff.getbbox()
            if bbox:
                im = im.crop(bbox)
        elif isinstance(rule, tuple):
            im = im.crop(rule)
        im.thumbnail((1100, 1400), Image.Resampling.LANCZOS)
        im.save(out_path, format="WEBP", quality=86, method=4)
    return str(out_path)


def upload_file(local_path: str, storage_path: str) -> str:
    data = Path(local_path).read_bytes()
    url = f"{SUPABASE_URL}/storage/v1/object/{BUCKET}/{storage_path}"
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "apikey": SERVICE_KEY,
            "Authorization": f"Bearer {SERVICE_KEY}",
            "Content-Type": "image/webp",
            "x-upsert": "true",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=40) as resp:
        resp.read()
    return f"{SUPABASE_URL}/storage/v1/object/public/{BUCKET}/{storage_path}"


def main():
    print(f"Processing {len(ITEMS)} unique Maple Style products...")
    upload_jobs = []
    prepared = []

    for order_idx, item in enumerate(ITEMS, start=1):
        main_idx, extra_idxs, title, brand, cat_id, preset_id, sizes, colors, fit_note, featured, badge_text = item
        sku = f"MAP-{order_idx:03d}"
        main_webp = f"{sku}.webp"
        local_main = convert_one_image(main_idx, main_webp)
        main_storage = f"catalog/{main_webp}"
        upload_jobs.append((local_main, main_storage))

        extra_storages = []
        for e_i, e_idx in enumerate(extra_idxs, start=2):
            e_webp = f"{sku}-{e_i}.webp"
            local_e = convert_one_image(e_idx, e_webp)
            e_storage = f"catalog/{e_webp}"
            upload_jobs.append((local_e, e_storage))
            extra_storages.append(f"{SUPABASE_URL}/storage/v1/object/public/{BUCKET}/{e_storage}")

        cost_p, sell_p, dept = PRESET_PRICES[preset_id]
        prepared.append({
            "sku": sku,
            "title": title,
            "brand": brand,
            "department": dept,
            "category_id": cat_id,
            "price_preset_id": preset_id,
            "currency": "USD",
            "cost_price": cost_p,
            "price": sell_p,
            "compare_at_price": None,
            "sizes": sizes,
            "sold_out_sizes": [],
            "colors": colors,
            "fit_note": fit_note,
            "description": "",
            "image_url": f"{SUPABASE_URL}/storage/v1/object/public/{BUCKET}/{main_storage}",
            "image_path": main_storage,
            "extra_images": extra_storages,
            "status": "active",
            "featured": featured,
            "is_new": True,
            "badge_text": badge_text,
            "sort_order": order_idx * 10,
        })

    print(f"Uploading {len(upload_jobs)} optimized WebP images to Supabase Storage...")
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        futures = [pool.submit(upload_file, lp, sp) for lp, sp in upload_jobs]
        for i, f in enumerate(concurrent.futures.as_completed(futures), start=1):
            f.result()
            if i % 40 == 0 or i == len(upload_jobs):
                print(f"  Uploaded {i}/{len(upload_jobs)} images")

    print(f"Upserting {len(prepared)} products into public.products...")
    for start in range(0, len(prepared), 50):
        batch = prepared[start:start + 50]
        req = urllib.request.Request(
            f"{SUPABASE_URL}/rest/v1/products?on_conflict=sku",
            data=json.dumps(batch).encode("utf-8"),
            headers={
                "apikey": SERVICE_KEY,
                "Authorization": f"Bearer {SERVICE_KEY}",
                "Content-Type": "application/json",
                "Prefer": "resolution=merge-duplicates,return=minimal",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=40) as resp:
            resp.read()
        print(f"  Upserted batch {start + 1}..{start + len(batch)}")

    print("DONE! Maple Style catalog seeded successfully.")


if __name__ == "__main__":
    main()
