import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/*
 * Base del botón. Dos cambios respecto a lo que trae shadcn de fábrica, y los
 * dos son la causa de que a un usuario de prueba se le salieran las palabras
 * por los lados en el teléfono:
 *
 * 1. SIN `whitespace-nowrap`. Con él, "Cargar mi historial desde el PDF" ocupa
 *    152px más de los que tiene la pantalla a 375px y se derrama fuera del
 *    botón. Una etiqueta larga tiene que partirse en dos líneas, no salirse.
 *    `text-center` es su pareja obligada: sin él la segunda línea queda a la
 *    izquierda (`justify-center` centra la caja de texto entera, no sus líneas).
 *
 * 2. `min-h-*` en vez de `h-*`. La altura fija era una trampa silenciosa: con
 *    `box-sizing: border-box`, si el relleno supera la altura, la caja de
 *    contenido se queda en CERO y el texto vive fuera de ella. `.calcular_btn`
 *    trae `p-7` (56px de relleno contra 36px de alto), así que TODOS los
 *    botones grandes de la app estaban en ese estado. Con `min-h` la altura es
 *    un suelo —los 44px de zona de toque— y el contenido manda.
 *
 * `max-w-full` es el cinturón de seguridad: un botón con `shrink-0` dentro de
 * una fila estrecha se salía de la pantalla (pasaba en /carrera).
 *
 * 3. `leading-tight` EXPLÍCITO, y es el arreglo menos visible y más importante.
 *    `text-sm` no trae solo un tamaño: trae `line-height: 1.25rem` pegado. Las
 *    utilidades de tamaño arbitrario (`text-[30px]`, `!text-[20px]`) fijan SOLO
 *    `font-size`, así que el interlineado se quedaba clavado en 20px pasara lo
 *    que pasara. Un botón de 30px de letra dentro de una caja de línea de 20px:
 *    las colas de la g y la p se cortan, y en cuanto la etiqueta ocupa dos
 *    líneas, se pisan. `leading-tight` es un número sin unidad (1.25), así que
 *    escala con el tamaño que ponga cada sitio de uso en vez de ignorarlo.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center text-center max-w-full rounded-md text-sm leading-tight font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline:
          "border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground",
        secondary:
          "border-2 border-borde bg-superficie text-tinta shadow-suave hover:border-primary/50",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        // 44px, no 36: es la zona de toque mínima en un teléfono, y es la que
        // la app ya venía escribiendo a mano (`min-h-[44px]`) en diez sitios.
        // Como suelo y no como altura fija, no estorba a nadie.
        default: "min-h-11 px-4 py-2",
        sm: "min-h-8 rounded-md px-3 text-xs",
        lg: "min-h-11 rounded-md px-8",
        // El de icono sí lleva alto fijo: es un cuadrado, no tiene texto que
        // ajustar y su forma depende de que alto y ancho coincidan.
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }